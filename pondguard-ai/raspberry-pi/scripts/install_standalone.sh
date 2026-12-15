#!/usr/bin/env bash
# ============================================================================
# PondGuard AI — Fresh SD Card Plug-and-Play Standalone Installer
# ============================================================================
# Run ONCE on a freshly flashed Raspberry Pi OS SD card:
#   cd ~/pondguard-ai/raspberry-pi
#   sudo bash scripts/install_standalone.sh
#
# What this script configures automatically:
#   1. Hardware UART (/dev/serial0) enabled & serial console disabled
#   2. User added to 'dialout' group for ESP32 UART/USB serial access
#   3. Python environment + FastAPI, Scikit-learn, pyserial, qrcode[pil]
#   4. Auto-boot systemd service (pondguard.service) using current path & user
#   5. Standalone Wi-Fi Access Point (PondGuard-AP @ 192.168.4.1)
# ============================================================================

set -e

if [ "$EUID" -ne 0 ]; then
  echo "[-] Please run with sudo: sudo bash scripts/install_standalone.sh"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PI_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
TARGET_USER="${SUDO_USER:-$(logname 2>/dev/null || echo pi)}"

echo "================================================================="
echo "  PondGuard AI — Standalone Plug-and-Play Setup"
echo "  Project Dir : $PI_DIR"
echo "  System User : $TARGET_USER"
echo "================================================================="
echo ""

# ── 1. Enable Hardware UART & Disable Serial Console ────────────────────────
echo "[1/5] Configuring UART hardware interface for ESP32..."
BOOT_CFG=""
CMDLINE_FILE=""
if [ -f /boot/firmware/config.txt ]; then
  BOOT_CFG="/boot/firmware/config.txt"
  CMDLINE_FILE="/boot/firmware/cmdline.txt"
elif [ -f /boot/config.txt ]; then
  BOOT_CFG="/boot/config.txt"
  CMDLINE_FILE="/boot/cmdline.txt"
fi

if [ -n "$BOOT_CFG" ]; then
  if ! grep -q "^enable_uart=1" "$BOOT_CFG"; then
    echo "enable_uart=1" >> "$BOOT_CFG"
    echo "      Added enable_uart=1 to $BOOT_CFG"
  fi
fi

if [ -n "$CMDLINE_FILE" ]; then
  # Remove serial login console so ESP32 can use /dev/serial0 cleanly
  sed -i -E 's/console=(serial0|ttyAMA0|ttyS0),[0-9]+ //g' "$CMDLINE_FILE"
  echo "      Cleaned serial console from $CMDLINE_FILE"
fi

usermod -aG dialout "$TARGET_USER" || true
echo "      Added $TARGET_USER to dialout group."

# ── 2. System Packages & Python Virtual Environment ─────────────────────────
echo "[2/5] Installing system dependencies & creating Python venv..."
apt-get update -q
apt-get install -y python3-venv python3-pip python3-dev \
  python3-numpy python3-pandas python3-sklearn python3-serial python3-pil \
  qrencode

# Install available pure-Python packages from fast Debian apt mirrors (avoids slow piwheels)
for pkg in python3-fastapi python3-uvicorn python3-pydantic python3-requests \
           python3-bcrypt python3-jwt python3-qrcode python3-httpx python3-pytest; do
  apt-get install -y "$pkg" || true
done

cd "$PI_DIR"
if [ ! -d "$PI_DIR/venv" ]; then
  sudo -u "$TARGET_USER" python3 -m venv --system-site-packages "$PI_DIR/venv"
fi

# --isolated ignores /etc/pip.conf (which forces piwheels.org) and uses PyPI with resume support
sudo -u "$TARGET_USER" "$PI_DIR/venv/bin/pip" install \
  --isolated \
  --default-timeout=120 --retries 15 --resume-retries 10 \
  -r "$PI_DIR/requirements.txt"

# ── 3. Initialize SQLite Database & Ownership ───────────────────────────────
echo "[3/5] Verifying directories & file ownership..."
mkdir -p "$PI_DIR/database" "$PI_DIR/ml/models"
chown -R "$TARGET_USER:$TARGET_USER" "$PI_DIR"

# ── 4. Install Auto-Boot Systemd Service ────────────────────────────────────
echo "[4/5] Installing auto-boot pondguard.service..."
cat > /etc/systemd/system/pondguard.service << EOF
[Unit]
Description=PondGuard AI Standalone Edge Platform
After=network.target local-fs.target

[Service]
Type=simple
User=$TARGET_USER
WorkingDirectory=$PI_DIR
ExecStart=$PI_DIR/venv/bin/python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
Environment=PYTHONUNBUFFERED=1

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable pondguard.service
systemctl restart pondguard.service

# ── 5. Configure Standalone Wi-Fi Access Point ──────────────────────────────
echo "[5/5] Configuring standalone Wi-Fi Access Point..."
bash "$SCRIPT_DIR/setup_ap.sh"

echo ""
echo "================================================================="
echo "  SETUP COMPLETE — REBOOT REQUIRED FOR UART CHANGES"
echo "  Run: sudo reboot"
echo ""
echo "  After reboot, your Raspberry Pi is 100% plug-and-play:"
echo "   - Wi-Fi AP : PondGuard-AP  (Pass: pondguard2026)"
echo "   - API URL  : http://192.168.4.1:8000"
echo "   - QR Code  : http://192.168.4.1:8000/api/qr/image"
echo "   - Logs     : sudo journalctl -u pondguard -f"
echo "================================================================="
