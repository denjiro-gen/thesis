# PondGuard AI — System Architecture & Specification

## 1. Executive Summary & Thesis Context
**Thesis Title:** *A Machine Learning-Based Solar-Powered IoT System for Predictive Water Quality Monitoring in Fish Ponds.*  
**System Name:** **PondGuard AI**  
**Engineering Domain:** Computer Engineering (Embedded Systems, Distributed IoT Edge, Machine Learning, Mobile Computing).

PondGuard AI is an **offline-first, solar-powered intelligent aquaculture water-quality monitoring ecosystem**. It continuously monitors critical chemical and physical pond parameters—**Dissolved Oxygen (DO)**, **pH**, **Ammonia (TAN & toxic un-ionized $NH_3$)**, and **Water Temperature**—alongside power metrics (**Battery Voltage**, **Solar Current**).

The architecture features a three-tier topology designed specifically for rural fish farm conditions where cellular/internet connectivity is intermittent or absent:
1. **Tier 1: Embedded IoT Edge (ESP32)** — Low-power microcontroller collecting analog/digital sensor readings, filtering noise, monitoring solar/battery health, maintaining a local fail-safe storage buffer, and transmitting over Wi-Fi.
2. **Tier 2: Local Farm Gateway & Edge Server (Raspberry Pi)** — Local server running FastAPI and SQLite, providing local LAN APIs, hostapd/mDNS networking, hosting edge ML inference (24h/48h forecasting), hazard evaluation, and automated sync queuing.
3. **Tier 3: Cloud Synchronization & Mobile Ecosystem (Supabase PostgreSQL + Expo React Native App)** — Centralized authentication, multi-pond dashboard, push notifications, administrative device provisioning, remote data backups, and bidirectional sync.

---

## 2. System Architecture Diagram

```mermaid
graph TD
    subgraph Solar_Power_System ["☀️ Solar Power & Hardware Subsystem"]
        SP[Solar Photovoltaic Panel 18V/30W] --> MPPT[Solar Charge Controller / TP4056]
        MPPT --> BATT[18650 Li-ion Battery Bank 12V/3.7V]
        BATT --> BUCK[DC-DC Buck Converter 5V/3.3V]
        BUCK --> ESP[ESP32 Microcontroller Node]
        INA[INA219 / Voltage Divider] -. Voltage & Current .-> ESP
    end

    subgraph Sensor_Array ["🔬 Water Quality Sensors"]
        S_DO[Dissolved Oxygen Probe & Signal Board] -->|Analog/UART| ESP
        S_PH[pH Sensor & Signal Board] -->|Analog ADC| ESP
        S_NH3[Ammonia Sensing Unit] -->|Analog/UART/RS485| ESP
        S_TEMP[DS18B20 1-Wire Temp Sensor] -->|1-Wire Digital| ESP
    end

    subgraph Tier1_ESP32 ["📟 Tier 1: ESP32 Edge Node"]
        ESP --> SEC_MEM[Secure Storage / NVS / Flash Ring-Buffer]
        ESP --> COMM_MOD[HTTP Client / REST Dispatcher]
    end

    subgraph Tier2_RaspberryPi ["🍓 Tier 2: Raspberry Pi Local Edge Server"]
        WIFI_NET{Local Wi-Fi Network\nTopology A: Router\nTopology B: Pi SoftAP}
        COMM_MOD -->|Local HTTP/JSON POST /api/readings| WIFI_NET
        WIFI_NET --> FASTAPI[FastAPI Local Server :8000]
        
        FASTAPI --> SQLITE[(SQLite Local DB\nWAL Mode)]
        FASTAPI --> RISK_ENG[Deterministic Risk & Hazard Engine]
        FASTAPI --> ML_SERV[ML Inference Engine\nRandom Forest 24h/48h]
        FASTAPI --> SYNC_WORKER[Background Cloud Sync Worker]
    end

    subgraph Tier3_Cloud ["☁️ Tier 3: Supabase Cloud Backend"]
        SYNC_WORKER -.->|HTTPS / REST Sync / Upsert| SUPA_DB[(Supabase PostgreSQL)]
        SUPA_AUTH[Supabase Auth & RLS] --> SUPA_DB
    end

    subgraph Client_Applications ["📱 Client Interfaces"]
        APP[React Native Expo Mobile App]
        LOCAL_WEB[Local Pi Emergency Web Dashboard]
        
        APP -->|Direct Local HTTP :8000\nOffline Mode| FASTAPI
        APP -.->|Remote HTTPS / REST\nOnline Mode| SUPA_DB
        LOCAL_WEB -->|Direct HTTP LAN| FASTAPI
    end
```

---

## 3. Component Boundaries & Responsibilities

### Tier 1: ESP32 Sensor Node
- **Processor:** ESP32-WROOM-32 (Dual Core Tensilica LX6 @ 240MHz, 520 KB SRAM, 4MB Flash).
- **Core Responsibilities:**
  - Modular hardware abstraction for sensors (DO, pH, Ammonia, Temperature).
  - Time-series ring buffer in Non-Volatile Storage (NVS/Flash) storing up to 72 hours of offline readings (approx. 864 readings at 5-minute sampling intervals).
  - Automatic retry with exponential backoff for HTTP data transmission to Pi.
  - Safe ADC sampling with multisampling/oversampling and calibration coefficients.
  - Power monitoring: battery voltage divider and solar current measurement.
  - Security: Device UUID, factory-flashed claim token hash, rejection of unauthorized remote commands.

### Tier 2: Raspberry Pi Local Edge Server
- **Hardware:** Raspberry Pi 4 Model B (2GB/4GB) or Raspberry Pi 3 Model B+.
- **Operating System:** Raspberry Pi OS Lite (64-bit Debian-based Linux).
- **Core Responsibilities:**
  - Ingestion endpoint (`POST /api/readings`) with sub-50ms response time.
  - SQLite persistent storage with Write-Ahead Logging (`PRAGMA journal_mode=WAL`) to handle concurrent reads/writes and survive unexpected power cuts.
  - Local ML Inference Service: scikit-learn models forecasting water quality 24 hours and 48 hours ahead.
  - Hazard Evaluation: Real-time checks against species-specific aquatic thresholds (DO < 3.0 mg/L, pH < 6.5 or > 8.5, un-ionized NH3 > 0.05 mg/L).
  - Cloud Synchronization Agent: Idempotent bidirectional sync with Supabase when WAN uplink is detected.
  - Network Gateway: Provides local DHCP/DNS via `dnsmasq` and SoftAP via `hostapd` when standalone (Option B).

### Tier 3: Supabase Cloud Backend
- **Core Responsibilities:**
  - PostgreSQL database with Row-Level Security (RLS) guaranteeing tenant isolation.
  - User identity, JWT authentication, and device ownership binding.
  - Remote cloud synchronization receiver with conflict resolution.
  - Cloud backup of pond historical data and global ML model registry.

### Mobile Client (React Native + Expo)
- **Core Responsibilities:**
  - Dual connectivity: Auto-detects local LAN Raspberry Pi (`http://pondguard.local:8000` or configured Pi IP) vs remote Supabase cloud.
  - QR Code scanner using Expo Camera for device provisioning.
  - Guided 14-step aquaculture configuration wizard.
  - Real-time live status, 24h/48h interactive forecast charts, alert history.
  - Offline local notification scheduling when running without cellular data.

---

## 4. Hardware Assumptions & Electrical Design

| Subsystem | Component | Specifications / Interfaces | Operating Voltage |
| :--- | :--- | :--- | :--- |
| **Microcontroller** | ESP32-WROOM-32 | Wi-Fi 802.11 b/g/n, Bluetooth v4.2 BR/EDR & BLE | 3.3V Logic (5V Micro-USB/VIN) |
| **Solar Panel** | Monocrystalline PV | 18V Open-Circuit (Voc), 12V Nominal, 30W Peak | 12V–18V DC |
| **Charge Controller**| MPPT / PWM Controller | 12V 10A Solar Charge Controller with Low-Voltage Cutoff | 12V System |
| **Battery Bank** | 18650 Li-ion 3S or 12V SLA | 12V Nominal (11.1V–12.6V), 6800mAh Capacity | 12V DC |
| **Power Converter** | DC-DC Step-Down Buck | LM2596 / MP1584EN High Efficiency Step-Down | Output: 5.0V @ 2A |
| **DO Sensor** | Galvanic / Optical DO Kit | 0–20 mg/L range, Analog 0–3.0V signal or UART | 3.3V / 5.0V |
| **pH Sensor** | Glass Probe + Signal Board | 0–14 pH range, Analog 0–3.0V signal | 5.0V / 3.3V |
| **Ammonia Sensor** | Electrochemical / Optical Probe | 0–5 mg/L TAN range, Analog / Modbus RS485 | 5.0V / 12V |
| **Water Temp** | DS18B20 Waterproof | -55°C to +125°C, Dallas 1-Wire Bus (4.7kΩ pull-up) | 3.3V / 5.0V |
| **Current / Power** | INA219 Bi-directional I2C | High-side current & bus voltage (0–26V, ±3.2A) | 3.3V (I2C: SDA=21, SCL=22) |
| **Battery Divider** | Resistor Divider | 100kΩ (R1) + 27kΩ (R2) ratio (Max 15V -> 3.18V ADC) | ESP32 ADC Input (GPIO 36/VP)|

---

## 5. Security & Privacy Model

1. **No Credentials in QR Codes:** The QR code printed on the physical device contains only:
   ```json
   {
     "v": 1,
     "id": "PG-DEV-8F2A109B",
     "batch": "2026-Q1",
     "token": "7a8b9c...one-time-claim-token"
   }
   ```
   No Wi-Fi credentials, no master database keys, and no persistent admin passwords.
2. **Device Claiming Flow:**
   - Device ships in `UNCLAIMED` status.
   - User scans QR code; mobile app sends `POST /api/devices/claim` with `device_id`, `claim_token`, and JWT auth.
   - Server checks cryptographic hash of claim token against database record.
   - Once claimed, server sets `owner_user_id`, status to `CLAIMED`, and invalidates token.
3. **Local API Protection:**
   - Pi API requires API Key (`X-Device-Key`) for ESP32 writes.
   - Mobile app uses session token or JWT for user operations on Pi.
4. **Cloud Database Security:**
   - Supabase Row-Level Security (RLS) ensures users can only access ponds and devices where `user_id = auth.uid()`.
   - The Supabase Service-Role key is strictly kept on the Raspberry Pi server / backend environment, never embedded into the mobile app bundle or ESP32 firmware.
