#!/usr/bin/env bash
# ============================================================
# PondGuard AI — Install & Start Auto-Boot Systemd Service
# ============================================================
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "[PondGuard] Installing service from $DIR/pondguard.service..."

sudo cp "$DIR/pondguard.service" /etc/systemd/system/pondguard.service
sudo systemctl daemon-reload
sudo systemctl enable --now pondguard

echo "[PondGuard] Service installed and started successfully!"
sudo systemctl status pondguard --no-pager

