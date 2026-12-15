# PondGuard AI — Installation & Deployment Guide

## 1. System Requirements

### Workstation / Development Environment (Windows / Mac / Linux)
- **Node.js:** v18.0.0 or newer (v22.15.0 LTS recommended).
- **Python:** 3.10 to 3.12 (Python 3.12.10 tested).
- **Git** & **VS Code**.
- **PlatformIO CLI / VS Code Extension** (for ESP32 firmware development).

### Raspberry Pi Local Edge Server
- **Hardware:** Raspberry Pi 4 Model B (2GB/4GB RAM) or Raspberry Pi 3 Model B+.
- **Storage:** 16GB or 32GB Class 10 High Endurance MicroSD card.
- **Operating System:** Raspberry Pi OS Lite (64-bit, Debian Bookworm).
- **Python:** Python 3.11/3.12 with `python3-venv`.

---

## 2. Windows Development Setup

### 2.1 Backend (FastAPI & ML Pipeline)
From the repository root (`pondguard-ai/`):

```powershell
# Navigate to Raspberry Pi backend directory
cd raspberry-pi

# Install dependencies (or into a virtual environment)
py -m pip install -r requirements.txt

# Run automated unit & integration tests
py -m pytest -v tests/test_api.py

# Run ML model training and evaluation
cd ml
py train_models.py
py -m pytest -v test_ml.py
cd ..

# Launch FastAPI local development server
py -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
API interactive documentation will be accessible at `http://localhost:8000/docs`.

---

### 2.2 Mobile Application (React Native Expo)
From the repository root:

```powershell
cd mobile

# Install dependencies
npm install

# Start Expo development bundler
npx expo start
```
- Press `w` to open in your web browser.
- Or scan the displayed QR code with the **Expo Go** app on Android or iOS.

---

### 2.3 ESP32 Firmware Development
```powershell
cd esp32

# Verify and compile PlatformIO firmware
pio run

# Flash to connected ESP32 board over USB COM port
pio run --target upload

# Monitor serial debug output
pio device monitor --baud 115200
```

---

## 3. Raspberry Pi Production Deployment

### 3.1 Step 1: Base Operating System & Packages
Log in to your Raspberry Pi via SSH:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y python3-pip python3-venv git hostapd dnsmasq sqlite3
```

### 3.2 Step 2: Clone Repository & Create Virtual Environment
```bash
git clone <your-repository-url> /home/pi/pondguard-ai
cd /home/pi/pondguard-ai/raspberry-pi

# Create isolated Python virtual environment
python3 -m venv /home/pi/pondguard-ai/venv
source /home/pi/pondguard-ai/venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 3.3 Step 3: Configure Network SoftAP (Topology B)
If deploying in an off-grid fishpond without an external router:
```bash
sudo chmod +x /home/pi/pondguard-ai/scripts/setup_softap.sh
sudo /home/pi/pondguard-ai/scripts/setup_softap.sh
```

### 3.4 Step 4: Install Systemd Service for Auto-start
```bash
sudo cp /home/pi/pondguard-ai/raspberry-pi/pondguard.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable pondguard.service
sudo systemctl start pondguard.service

# Check service status
sudo systemctl status pondguard.service
```

---

## 4. SQLite Database Backup & Recovery

The SQLite database uses Write-Ahead Logging (`WAL` mode) located at:
`/home/pi/pondguard-ai/raspberry-pi/database/pondguard.db`

### Safe Backup Command (Zero Downtime)
```bash
sqlite3 /home/pi/pondguard-ai/raspberry-pi/database/pondguard.db ".backup '/home/pi/backups/pondguard_backup_$(date +%Y%m%d_%H%M%S).db'"
```

### Restore Command
```bash
sudo systemctl stop pondguard.service
cp /home/pi/backups/pondguard_backup_20261012.db /home/pi/pondguard-ai/raspberry-pi/database/pondguard.db
sudo systemctl start pondguard.service
```
