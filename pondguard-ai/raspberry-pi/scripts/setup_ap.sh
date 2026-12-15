#!/usr/bin/env bash
# ============================================================================
# PondGuard AI — Standalone Wi-Fi Access Point Setup for Raspberry Pi
# Supports both modern Raspberry Pi OS (Bookworm/Trixie with NetworkManager)
# and legacy Raspberry Pi OS (Bullseye with dhcpcd + hostapd + dnsmasq).
#
# Usage:
#   sudo bash scripts/setup_ap.sh
# ============================================================================

set -e

AP_SSID="${AP_SSID:-PondGuard-AP}"
AP_PASS="${AP_PASS:-pondguard2026}"
AP_IP="${AP_IP:-192.168.4.1}"
AP_IFACE="${AP_IFACE:-wlan0}"
CHANNEL="${CHANNEL:-7}"

if [ "$EUID" -ne 0 ]; then
  echo "[-] Please run as root: sudo bash scripts/setup_ap.sh"
  exit 1
fi

echo "============================================"
echo "  PondGuard AI — Wi-Fi AP Setup"
echo "  SSID    : $AP_SSID"
echo "  Password: $AP_PASS"
echo "  Pi IP   : $AP_IP"
echo "============================================"

# Ensure Wi-Fi radio is not RF-killed
if command -v rfkill >/dev/null 2>&1; then
  rfkill unblock wifi || true
fi

if command -v nmcli >/dev/null 2>&1 && systemctl is-active --quiet NetworkManager; then
  echo "[+] Detected active NetworkManager (Raspberry Pi OS Bookworm/Trixie)."

  # Remove any old PondGuard AP profile
  nmcli connection delete "$AP_SSID" 2>/dev/null || true
  nmcli connection delete "PondGuard-Edge-AP" 2>/dev/null || true

  # Create persistent auto-starting Wi-Fi hotspot
  nmcli connection add type wifi ifname "$AP_IFACE" con-name "$AP_SSID" autoconnect yes ssid "$AP_SSID"
  nmcli connection modify "$AP_SSID" connection.autoconnect-priority 100
  nmcli connection modify "$AP_SSID" 802-11-wireless.mode ap 802-11-wireless.band bg 802-11-wireless.channel "$CHANNEL"
  nmcli connection modify "$AP_SSID" wifi-sec.key-mgmt wpa-psk
  nmcli connection modify "$AP_SSID" wifi-sec.psk "$AP_PASS"
  nmcli connection modify "$AP_SSID" ipv4.method shared ipv4.addresses "${AP_IP}/24"

  nmcli connection up "$AP_SSID"
  echo "[+] NetworkManager AP '$AP_SSID' active and set to auto-start on boot!"
else
  echo "[+] Using hostapd + dnsmasq (legacy dhcpcd setup)..."
  apt-get update -q
  apt-get install -y hostapd dnsmasq

  systemctl stop hostapd dnsmasq 2>/dev/null || true

  if ! grep -q "interface $AP_IFACE" /etc/dhcpcd.conf 2>/dev/null; then
    cat >> /etc/dhcpcd.conf << EOF

# PondGuard AP static IP
interface $AP_IFACE
  static ip_address=${AP_IP}/24
  nohook wpa_supplicant
EOF
  fi

  cat > /etc/dnsmasq.d/pondguard.conf << EOF
interface=$AP_IFACE
dhcp-range=192.168.4.100,192.168.4.200,255.255.255.0,24h
domain=pondguard.local
address=/pondguard.local/$AP_IP
EOF

  cat > /etc/hostapd/hostapd.conf << EOF
interface=$AP_IFACE
driver=nl80211
ssid=$AP_SSID
hw_mode=g
channel=$CHANNEL
wmm_enabled=0
macaddr_acl=0
auth_algs=1
ignore_broadcast_ssid=0
wpa=2
wpa_passphrase=$AP_PASS
wpa_key_mgmt=WPA-PSK
wpa_pairwise=TKIP
rsn_pairwise=CCMP
EOF

  sed -i 's|#DAEMON_CONF=""|DAEMON_CONF="/etc/hostapd/hostapd.conf"|' /etc/default/hostapd || true
  systemctl unmask hostapd
  systemctl enable hostapd dnsmasq
  systemctl restart dhcpcd || true
  sleep 2
  systemctl start hostapd dnsmasq
  echo "[+] hostapd + dnsmasq AP '$AP_SSID' active!"
fi

echo ""
echo "============================================"
echo "  PondGuard AP Ready!"
echo "  SSID    : $AP_SSID"
echo "  Password: $AP_PASS"
echo "  API URL : http://${AP_IP}:8000"
echo "  QR PNG  : http://${AP_IP}:8000/api/qr/image"
echo "============================================"
