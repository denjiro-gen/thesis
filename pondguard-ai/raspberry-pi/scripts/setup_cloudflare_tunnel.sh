#!/usr/bin/env bash
# ============================================================================
# PondGuard AI — Cloudflare Tunnel Setup & Launcher for Raspberry Pi 3B
# Allows mobile app to connect from ANY network (4G/5G, outside farm, anywhere)
# ============================================================================

set -e

echo "============================================================"
echo " PondGuard AI — Setting up Cloudflare Tunnel (Option A)     "
echo "============================================================"

# 1. Check if cloudflared is installed
if ! command -v cloudflared &> /dev/null; then
    echo "cloudflared not found. Detecting architecture and downloading..."
    ARCH=$(dpkg --print-architecture)
    echo "Detected CPU Architecture: $ARCH"

    if [ "$ARCH" = "arm64" ] || [ "$ARCH" = "aarch64" ]; then
        DEB_URL="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb"
    elif [ "$ARCH" = "armhf" ] || [ "$ARCH" = "arm" ]; then
        DEB_URL="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm.deb"
    else
        DEB_URL="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb"
    fi

    echo "Downloading package from: $DEB_URL"
    curl -L --output /tmp/cloudflared.deb "$DEB_URL"
    echo "Installing cloudflared..."
    sudo dpkg -i /tmp/cloudflared.deb
    rm -f /tmp/cloudflared.deb
    echo "cloudflared successfully installed!"
else
    echo "cloudflared is already installed."
fi

echo ""
echo "============================================================"
echo "Starting Quick Cloudflare Tunnel for Edge Server on port 8000..."
echo "LOOK FOR THE https://*.trycloudflare.com URL IN THE LOG BELOW!"
echo "Copy that URL into your PondGuard Mobile App Settings!"
echo "Press Ctrl+C to stop the tunnel."
echo "============================================================"
echo ""

exec cloudflared tunnel --url http://localhost:8000
