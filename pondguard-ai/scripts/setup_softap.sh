#!/usr/bin/env bash
# ============================================================================
# PondGuard AI — Raspberry Pi Autonomous SoftAP Setup Script (Topology B)
# Creates a standalone local farm Wi-Fi network without external router.
# ============================================================================

set -e

echo "=== Configuring PondGuard AI Autonomous SoftAP (192.168.4.1) ==="

# 1. Install hostapd and dnsmasq
apt-get update
apt-get install -y hostapd dnsmasq

# 2. Stop services during configuration
systemctl stop hostapd
systemctl stop dnsmasq

# 3. Configure static IP on wlan0 in /etc/dhcpcd.conf
cat << 'EOF' >> /etc/dhcpcd.conf

# --- PondGuard AI Edge Gateway Static IP ---
interface wlan0
    static ip_address=192.168.4.1/24
    nohook wpa_supplicant
EOF

# 4. Configure dnsmasq DHCP server
cat << 'EOF' > /etc/dnsmasq.d/pondguard.conf
interface=wlan0
dhcp-range=192.168.4.10,192.168.4.80,255.255.255.0,24h
domain=pondguard.local
address=/pondguard.local/192.168.4.1
EOF

# 5. Configure hostapd Wi-Fi access point
cat << 'EOF' > /etc/hostapd/hostapd.conf
interface=wlan0
driver=nl80211
ssid=PondGuard-Edge-Gateway
hw_mode=g
channel=7
wmm_enabled=0
macaddr_acl=0
auth_algs=1
ignore_broadcast_ssid=0
wpa=2
wpa_passphrase=thesis2026
wpa_key_mgmt=WPA-PSK
wpa_pairwise=TKIP
rsn_pairwise=CCMP
EOF

echo 'DAEMON_CONF="/etc/hostapd/hostapd.conf"' > /etc/default/hostapd

# 6. Unmask and enable services
systemctl unmask hostapd
systemctl enable hostapd
systemctl restart hostapd
systemctl restart dnsmasq

echo "✓ PondGuard SoftAP operational on SSID 'PondGuard-Edge-Gateway' (IP: 192.168.4.1)"
