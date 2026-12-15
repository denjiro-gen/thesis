#!/usr/bin/env bash
# ==============================================================================
# PondGuard AI — Standalone Wi-Fi Access Point Setup Script for Raspberry Pi
# Allows ESP32 nodes and farmer laptops/phones to connect directly to the Pi
# without needing an external router or internet connectivity.
# ==============================================================================

set -e

AP_SSID="PondGuard-Edge-AP"
AP_PASSWORD="pondguardedge"
AP_IP="192.168.4.1/24"

echo "================================================================="
echo "PondGuard AI: Configuring Standalone Offline Edge Access Point..."
echo "================================================================="

# Check for root privileges
if [ "$EUID" -ne 0 ]; then
  echo "[-] Please run as root: sudo bash setup_offline_ap.sh"
  exit 1
fi

if command -v nmcli >/dev/null 2>&1; then
    echo "[+] Using NetworkManager (Debian Bookworm default)..."
    
    # Remove old connection if exists
    nmcli connection delete "$AP_SSID" 2>/dev/null || true
    
    # Create Access Point hotspot
    nmcli connection add type wifi ifname wlan0 con-name "$AP_SSID" autoconnect yes ssid "$AP_SSID"
    nmcli connection modify "$AP_SSID" 802-11-wireless.mode ap 802-11-wireless.band bg
    nmcli connection modify "$AP_SSID" wifi-sec.key-mgmt wpa-psk
    nmcli connection modify "$AP_SSID" wifi-sec.psk "$AP_PASSWORD"
    nmcli connection modify "$AP_SSID" ipv4.method shared ipv4.addresses "$AP_IP"
    
    nmcli connection up "$AP_SSID"
    echo "[+] Standalone AP '$AP_SSID' is active at IP 192.168.4.1!"
else
    echo "[+] NetworkManager not detected. Installing hostapd and dnsmasq..."
    apt-get update
    apt-get install -y hostapd dnsmasq
    
    systemctl stop hostapd || true
    systemctl stop dnsmasq || true
    
    # Configure static IP in dhcpcd.conf
    cat <<EOF >> /etc/dhcpcd.conf
interface wlan0
    static ip_address=192.168.4.1/24
    nohook wpa_supplicant
EOF

    # Configure dnsmasq DHCP range
    cat <<EOF > /etc/dnsmasq.d/pondguard.conf
interface=wlan0
dhcp-range=192.168.4.10,192.168.4.50,255.255.255.0,24h
domain=pondguard.local
address=/pondguard.local/192.168.4.1
EOF

    # Configure hostapd
    cat <<EOF > /etc/hostapd/hostapd.conf
interface=wlan0
driver=nl80211
ssid=$AP_SSID
hw_mode=g
channel=7
wmm_enabled=0
macaddr_acl=0
auth_algs=1
ignore_broadcast_ssid=0
wpa=2
wpa_passphrase=$AP_PASSWORD
wpa_key_mgmt=WPA-PSK
wpa_pairwise=TKIP
rsn_pairwise=CCMP
EOF

    sed -i 's|#DAEMON_CONF=""|DAEMON_CONF="/etc/hostapd/hostapd.conf"|g' /etc/default/hostapd

    systemctl unmask hostapd
    systemctl enable hostapd dnsmasq
    systemctl start hostapd dnsmasq
    echo "[+] Standalone AP '$AP_SSID' configured with hostapd!"
fi

echo "================================================================="
echo "PondGuard Offline Edge AP Ready!"
echo "SSID:     $AP_SSID"
echo "Password: $AP_PASSWORD"
echo "Gateway:  192.168.4.1"
echo "Dashboard: http://192.168.4.1:8000/monitor"
echo "API Endpoint: http://192.168.4.1:8000/api/readings"
echo "================================================================="
