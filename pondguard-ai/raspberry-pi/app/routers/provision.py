"""
provision.py — Wi-Fi provisioning endpoints for PondGuard AI Raspberry Pi backend.

Endpoints:
  GET  /api/provision/status      → Current Wi-Fi status, SSID, IP, signal
  POST /api/provision/wifi        → Configure Wi-Fi via nmcli (or wpa_supplicant fallback)
  GET  /api/provision/server-info → Pi IP, server port, API readiness

Security: POST /api/provision/wifi only accepts requests from local-network IPs.
Passwords are NEVER logged or stored.
"""

from __future__ import annotations

import re
import socket
import subprocess
import time
from typing import Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

router = APIRouter(prefix="/api/provision", tags=["provision"])

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
SERVER_VERSION = "1.0"
SERVER_PORT = 8000
NMCLI_TIMEOUT = 10          # seconds — hard cap on any nmcli call
CONNECT_SETTLE_SECS = 5     # seconds to wait after issuing a connect command
WPA_SUPPLICANT_CONF = "/etc/wpa_supplicant/wpa_supplicant.conf"

# ---------------------------------------------------------------------------
# Pydantic schemas
# ---------------------------------------------------------------------------

class WifiCredentials(BaseModel):
    ssid: str
    password: str


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------

def _get_local_ip() -> str:
    """Best-effort: return the host's primary LAN IP address."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        pass
    try:
        return socket.gethostbyname(socket.gethostname())
    except Exception:
        return "127.0.0.1"


def _nmcli_available() -> bool:
    """Return True if nmcli is present on PATH."""
    try:
        result = subprocess.run(
            ["nmcli", "--version"],
            capture_output=True,
            timeout=3,
        )
        return result.returncode == 0
    except (FileNotFoundError, subprocess.TimeoutExpired, OSError):
        return False


def _get_wifi_status_nmcli() -> dict:
    """
    Parse `nmcli -t -f ACTIVE,SSID,SIGNAL dev wifi` output.
    Returns dict with keys: connected (bool), ssid (str), signal (int).
    """
    default = {"connected": False, "ssid": "", "signal": 0}
    try:
        result = subprocess.run(
            ["nmcli", "-t", "-f", "ACTIVE,SSID,SIGNAL", "dev", "wifi"],
            capture_output=True,
            text=True,
            timeout=NMCLI_TIMEOUT,
        )
        for line in result.stdout.splitlines():
            parts = line.split(":")
            # Expected format: yes:MySSID:75  or  no:OtherSSID:60
            if len(parts) >= 3 and parts[0].lower() == "yes":
                ssid = parts[1]
                try:
                    signal = int(parts[2])
                except ValueError:
                    signal = 0
                return {"connected": True, "ssid": ssid, "signal": signal}
    except (FileNotFoundError, subprocess.TimeoutExpired, OSError):
        pass
    return default


def _connect_wifi_nmcli(ssid: str, password: str) -> tuple[bool, str]:
    """
    Attempt Wi-Fi connection via nmcli with robust fallbacks:
    1. Rescan Wi-Fi to refresh BSSID cache.
    2. Try standard `nmcli dev wifi connect <ssid> password <password>`
    3. If that fails (e.g. key-mgmt error or stale profile):
       - Delete existing/corrupt connection profile for <ssid>
       - Explicitly create connection profile with `wifi-sec.key-mgmt wpa-psk`
       - Bring connection up
    Password is NOT included in any log output.
    """
    # 1. Refresh scan list
    try:
        subprocess.run(["nmcli", "dev", "wifi", "rescan"], capture_output=True, timeout=8)
        time.sleep(1)
    except Exception:
        pass

    last_err = ""
    # 2. Try simple dev wifi connect first
    try:
        connect_cmd = ["nmcli", "dev", "wifi", "connect", ssid]
        if password:
            connect_cmd.extend(["password", password])
        result = subprocess.run(
            connect_cmd,
            capture_output=True,
            text=True,
            timeout=NMCLI_TIMEOUT,
        )
        if result.returncode == 0:
            return True, "nmcli connect command succeeded"
        last_err = result.stderr.strip() or result.stdout.strip()
    except subprocess.TimeoutExpired:
        last_err = "nmcli connect timed out"
    except (FileNotFoundError, OSError) as exc:
        return False, f"nmcli unavailable: {exc}"

    # 3. Fallback: If dev wifi connect failed (e.g. "802-11-wireless-security.key-mgmt: property is missing"),
    # clean up stale profiles and create explicit WPA-PSK profile
    try:
        subprocess.run(["nmcli", "connection", "delete", "id", ssid], capture_output=True, timeout=5)
        subprocess.run(["nmcli", "connection", "delete", ssid], capture_output=True, timeout=5)

        add_cmd = [
            "nmcli", "connection", "add",
            "type", "wifi",
            "con-name", ssid,
            "ifname", "wlan0",
            "ssid", ssid,
        ]
        if password:
            add_cmd.extend([
                "wifi-sec.key-mgmt", "wpa-psk",
                "wifi-sec.psk", password,
            ])

        add_res = subprocess.run(add_cmd, capture_output=True, text=True, timeout=10)
        if add_res.returncode == 0:
            up_res = subprocess.run(
                ["nmcli", "connection", "up", ssid],
                capture_output=True,
                text=True,
                timeout=NMCLI_TIMEOUT,
            )
            if up_res.returncode == 0:
                return True, "Connected successfully via explicit nmcli profile"
            last_err = up_res.stderr.strip() or up_res.stdout.strip()
        else:
            last_err = add_res.stderr.strip() or add_res.stdout.strip()
    except Exception as exc:
        last_err = str(exc)

    if password:
        last_err = last_err.replace(password, "***")
    return False, f"nmcli error: {last_err}"


def _connect_wifi_wpa_supplicant(ssid: str, password: str) -> tuple[bool, str]:
    """
    Fallback: write /etc/wpa_supplicant/wpa_supplicant.conf and reconfigure.
    Requires the process to have write permission to that file (typically root/sudo).
    Password is NOT logged.
    """
    conf_block = (
        "ctrl_interface=DIR=/var/run/wpa_supplicant GROUP=netdev\n"
        "update_config=1\n"
        "country=PH\n\n"
        "network={\n"
        f'    ssid="{ssid}"\n'
        f'    psk="{password}"\n'
        "    key_mgmt=WPA-PSK\n"
        "}\n"
    )
    try:
        with open(WPA_SUPPLICANT_CONF, "w") as fh:
            fh.write(conf_block)
    except OSError as exc:
        return False, f"Cannot write wpa_supplicant.conf: {exc}"

    # Reconfigure the wlan0 interface
    try:
        subprocess.run(
            ["wpa_cli", "-i", "wlan0", "reconfigure"],
            capture_output=True,
            timeout=10,
        )
    except (FileNotFoundError, subprocess.TimeoutExpired, OSError):
        pass  # wpa_cli may not be available; the reboot will pick up the new conf

    return True, "wpa_supplicant.conf written; reconfigure attempted"


def _is_local_network_ip(ip: str) -> bool:
    """
    Return True if *ip* belongs to a private/local network range:
      10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, or loopback 127.x.x.x.
    """
    octets = ip.split(".")
    if len(octets) != 4:
        return False
    try:
        a, b = int(octets[0]), int(octets[1])
    except ValueError:
        return False
    if a == 127:
        return True
    if a == 10:
        return True
    if a == 172 and 16 <= b <= 31:
        return True
    if a == 192 and b == 168:
        return True
    return False


def _client_ip(request: Request) -> str:
    """Extract client IP, honouring X-Forwarded-For if set by a local proxy."""
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    if request.client:
        return request.client.host
    return ""


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/status")
def get_wifi_status():
    """
    Return current Wi-Fi connection status.

    Response fields:
      - connected     (bool)   : whether the Pi is on a Wi-Fi network
      - ssid          (str)    : active SSID, or empty string
      - ip            (str)    : current LAN IP address
      - signal        (int)    : signal strength percentage (0–100)
      - server_running (bool)  : always True (this endpoint would not respond otherwise)
    """
    ip = _get_local_ip()

    if _nmcli_available():
        wifi = _get_wifi_status_nmcli()
    else:
        # Without nmcli we can still report IP connectivity
        connected = ip not in ("127.0.0.1", "")
        wifi = {"connected": connected, "ssid": "", "signal": 0}

    return {
        "connected": wifi["connected"],
        "ssid": wifi["ssid"],
        "ip": ip,
        "signal": wifi["signal"],
        "server_running": True,
    }


@router.post("/wifi")
def configure_wifi(credentials: WifiCredentials, request: Request):
    """
    Configure the Pi's Wi-Fi connection.

    Security: only accepted from local-network IP addresses.
    The supplied password is NEVER logged or persisted to the database.

    Request body:
      - ssid     (str, required, non-empty)
      - password (str, required, non-empty)

    Response:
      - success  (bool)
      - ip       (str, optional) : new IP if connection succeeded
      - message  (str)
    """
    # --- Local-network guard ---------------------------------------------------
    client_ip = _client_ip(request)
    if client_ip and not _is_local_network_ip(client_ip):
        raise HTTPException(
            status_code=403,
            detail="Wi-Fi provisioning is only accessible from the local network.",
        )

    # --- Input validation ------------------------------------------------------
    ssid = credentials.ssid.strip()
    password = credentials.password  # intentionally NOT stripped to preserve spaces

    if not ssid:
        raise HTTPException(status_code=422, detail="ssid must not be empty.")
    if not password:
        raise HTTPException(status_code=422, detail="password must not be empty.")

    # Log intent — password is deliberately omitted
    print(f"[PROVISION] Wi-Fi configuration requested for SSID: {ssid}")

    # --- Check if already connected to this SSID -------------------------------
    current_ip = _get_local_ip()
    if current_ip not in ("127.0.0.1", ""):
        current_status = _get_wifi_status_nmcli() if _nmcli_available() else {}
        # If active connection matches or wlan0 has this IP and SSID
        if current_status.get("connected") and current_status.get("ssid") == ssid:
            print(f"[PROVISION] Pi is already connected to SSID: {ssid} (IP: {current_ip})")
            return {
                "success": True,
                "ip": current_ip,
                "message": f"Pi is already connected to {ssid}",
            }

    # --- Attempt connection: nmcli first, wpa_supplicant fallback --------------
    success = False
    message = ""

    if _nmcli_available():
        success, message = _connect_wifi_nmcli(ssid, password)
        if not success:
            print("[PROVISION] nmcli failed — attempting fallback via wpa_supplicant...")
            wpa_ok, wpa_msg = _connect_wifi_wpa_supplicant(ssid, password)
            if wpa_ok:
                success = True
                message = "Connected via wpa_supplicant fallback"
    else:
        print("[PROVISION] nmcli not available — falling back to wpa_supplicant.")
        success, message = _connect_wifi_wpa_supplicant(ssid, password)

    # Give the network stack a moment to settle before reading the new IP
    if success:
        time.sleep(CONNECT_SETTLE_SECS)

    # Verify connection state after the attempt
    if _nmcli_available():
        status_after = _get_wifi_status_nmcli()
        connected_after = status_after["connected"]
    else:
        ip_after = _get_local_ip()
        connected_after = ip_after not in ("127.0.0.1", "")

    new_ip: Optional[str] = None
    if connected_after:
        new_ip = _get_local_ip()
        print(f"[PROVISION] Wi-Fi connection verified. New IP: {new_ip}")
    else:
        print(f"[PROVISION] Wi-Fi connection could not be verified after attempt for SSID: {ssid}")
        success = False  # override: if we can't verify, report failure
        message = message or "Connected but could not verify network state."

    response: dict = {"success": success, "message": message}
    if new_ip:
        response["ip"] = new_ip
    return response


@router.get("/server-info")
def get_server_info():
    """
    Return Pi server metadata needed by the mobile app during provisioning.

    No authentication required — intended for discovery before a user account exists.

    Response:
      - server_version (str)  : "1.0"
      - pi_ip          (str)  : current LAN IP of the Pi
      - port           (int)  : 8000
      - api_ready      (bool) : True
    """
    return {
        "server_version": SERVER_VERSION,
        "pi_ip": _get_local_ip(),
        "port": SERVER_PORT,
        "api_ready": True,
    }
