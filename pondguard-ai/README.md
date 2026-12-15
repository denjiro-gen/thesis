# PondGuard AI — Offline-First Intelligent Fishpond Monitoring System

**College of Computer Engineering Thesis**  
**Title:** *“A Machine Learning-Based Solar-Powered IoT System for Predictive Water Quality Monitoring in Fish Ponds.”*

---

## 🌊 Overview

**PondGuard AI** is a complete, production-grade water-quality monitoring ecosystem engineered specifically for off-grid and rural aquaculture environments. The system continuously monitors **Dissolved Oxygen (DO)**, **pH**, **Ammonia (TAN & toxic un-ionized $NH_3$)**, **Water Temperature**, and **Solar/Battery Power**, providing autonomous edge forecasting and early hazard warnings.

---

## 🏛️ System Architecture

```
+-------------------+      Local Wi-Fi (SoftAP / LAN)      +-------------------------+
|  ESP32 Edge Node  | -----------------------------------> |  Raspberry Pi Server    |
|  Solar + Sensors  |       HTTP JSON REST Ingest          |  FastAPI + SQLite (WAL) |
|  Flash Buffer     |                                      |  Edge ML 24h/48h        |
+-------------------+                                      +------------+------------+
                                                                        |
                                   +------------------------------------+
                                   | (When WAN is restored)
                                   v
+--------------------+   HTTPS REST   +-------------------------+
| React Native Mobile| <------------> | Supabase Cloud Backend  |
| Expo (16 Screens)  |                | PostgreSQL with RLS     |
+--------------------+                +-------------------------+
```

---

## 📁 Monorepo Structure

```
pondguard-ai/
├── mobile/                   # React Native Expo TypeScript application (16 functional screens)
│   ├── App.tsx               # Root navigation & state machine router
│   ├── src/screens/          # 16 complete screens (Live, Forecast, Risk, Wizard, Calibration, etc.)
│   ├── src/components/       # MetricCard, InteractiveChart, SimulationBadge
│   └── src/services/         # API service & simulated aquaculture datasets
│
├── raspberry-pi/             # Local edge gateway backend
│   ├── app/                  # FastAPI service (readings, devices, ponds, forecasts, alerts, sync)
│   ├── database/             # SQLite schema with WAL mode & versioned configurations
│   ├── ml/                   # Machine learning pipeline (dataset generator, feature engineering, RF)
│   ├── tests/                # Automated pytest integration test suite (12 tests)
│   └── pondguard.service     # Systemd service for auto-start upon boot
│
├── esp32/                    # Arduino C++ modular firmware (PlatformIO)
│   ├── include/config.h      # Pinout (strictly ADC1), intervals, power constants
│   ├── src/sensor_manager.cpp# Sensor drivers with calibrated conversion & simulation mode
│   ├── src/power_monitor.cpp # Battery voltage divider & INA219 solar current monitor
│   ├── src/offline_queue.cpp # Bounded circular ring buffer (up to 72h store-and-forward)
│   └── src/network_client.cpp# Wi-Fi manager & HTTP REST dispatcher
│
├── cloud/                    # Cloud backend migrations
│   └── migrations/           # 001_initial_schema.sql (PostgreSQL, RLS policies, claim_device function)
│
├── scripts/                  # Operational utilities
│   ├── generate_device_qr.py # Cryptographic QR label generator & manifest
│   └── setup_softap.sh       # Raspberry Pi autonomous Wi-Fi SoftAP setup script
│
└── docs/                     # Architectural & thesis documentation
    ├── architecture.md       # High-level architecture, component boundaries, security
    ├── wiring.md             # Pinouts, star ground, galvanic isolation, chemical formulas
    ├── api.md                # OpenAPI REST endpoint specifications
    ├── offline-mode.md       # Topologies A & B, store-and-forward, conflict resolution
    ├── ml-methodology.md     # Diurnal dynamics, persistence baselines, walk-forward CV
    ├── development-roadmap.md# Detailed 9-phase roadmap and milestones
    ├── installation.md       # Windows development & Raspberry Pi deployment instructions
    └── testing.md            # Automated test results & thesis acceptance checklist
```

---

## 🚀 Quick Start Guide

### 1. Run Raspberry Pi Backend Tests & API
```powershell
cd raspberry-pi
py -m pip install -r requirements.txt
py -m pytest -v tests/test_api.py
py -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Interactive Swagger API documentation will be available at: `http://localhost:8000/docs`

### 2. Run Machine Learning Training & Validation
```powershell
cd raspberry-pi/ml
py train_models.py
py -m pytest -v test_ml.py
```
- Validates model using `TimeSeriesSplit` across 60 days of chronologically split telemetry.
- Outperforms Naive Persistence baseline by **+11.6%** in DO RMSE and **+85.2%** in pH MAE.

### 3. Run Mobile Application
```powershell
cd mobile
npm install
npx expo start
```
Press `w` to launch the web dashboard, or scan the QR code using the **Expo Go** mobile app.

### 4. Flash ESP32 Firmware
```powershell
cd esp32
pio run --target upload
pio device monitor --baud 115200
```
