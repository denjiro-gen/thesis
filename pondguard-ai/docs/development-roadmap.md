# PondGuard AI — Engineering Development Roadmap & Verification Plan

## 1. Roadmap Overview & Phased Execution

To ensure complete, verifiable quality without hand-waving or untested code, the PondGuard AI ecosystem is developed in 9 methodical phases:

```
+---------------------------------------------------------------------------------------+
|                                  DEVELOPMENT PHASES                                   |
|                                                                                       |
|  [Phase 1] Architecture, Data Models, Hardware Specs & Roadmap                        |
|      |                                                                                |
|  [Phase 2] Mobile Application (React Native Expo, 16 functional screens, simulated)   |
|      |                                                                                |
|  [Phase 3] Raspberry Pi Local Server (FastAPI, SQLite, CRUD, Health & Ingestion)      |
|      |                                                                                |
|  [Phase 4] ESP32 Firmware (C++, Modular Drivers, Simulation, Flash Buffer, HTTP)       |
|      |                                                                                |
|  [Phase 5] QR Provisioning & Device Registration Subsystem                            |
|      |                                                                                |
|  [Phase 6] Offline Communication & Bidirectional Synchronization                      |
|      |                                                                                |
|  [Phase 7] Machine Learning Pipeline (Persistence baseline, RF 24h/48h, Risk engine) |
|      |                                                                                |
|  [Phase 8] Cloud Backend & Security (Supabase, RLS, Auth, Secret isolation)           |
|      |                                                                                |
|  [Phase 9] End-to-End Integration, Validation Tests, Hardware & Installation Docs     |
+---------------------------------------------------------------------------------------+
```

---

## 2. Phase Breakdown & Acceptance Criteria

### Phase 1: Architecture, Data Models, and Hardware Assumptions
- **Deliverables:**
  - `docs/architecture.md`: Complete system topology, boundaries, and security.
  - `docs/wiring.md`: Complete pinout, analog constraints, and ammonia scientific distinction.
  - `docs/api.md`: Full REST API contract.
  - `docs/offline-mode.md`: Store-and-forward, Topologies A & B, conflict resolution.
  - `docs/ml-methodology.md`: Autoregressive formulation, baselines, and risk engine rules.
  - `raspberry-pi/database/schema.sql`: Production SQLite schema.
  - `cloud/migrations/001_initial_schema.sql`: Supabase PostgreSQL migration with RLS.
- **Verification:** Schema files syntax-checked.

---

### Phase 2: Mobile Application (React Native + Expo)
- **Deliverables:**
  - Complete 16 functional screens:
    1. Welcome, Registration & Login
    2. Home Dashboard (Multi-pond overview)
    3. Add-Device QR Scanner
    4. Device Claim & Pairing
    5. Fishpond Registration Wizard (14-field validated flow)
    6. Device & Sensor Configuration
    7. Live Pond Monitoring (Real-time telemetry, stale-data indicators)
    8. Historical Readings & Interactive Charts
    9. 24-hour & 48-hour Predictive Forecast Dashboard
    10. Risk Assessment & Alert Details
    11. Notification History
    12. Sensor Calibration & Maintenance
    13. Device Health, Battery & Solar Telemetry
    14. Offline Data & Synchronization Status
    15. Model Performance & Prediction History (MAE/RMSE vs Baseline)
    16. User Profile & Application Settings
  - Service abstraction layer: toggleable between Local Pi API and Cloud Supabase.
- **Verification:** React Native Expo project structure and buildable components.

---

### Phase 3: Raspberry Pi FastAPI & SQLite Backend
- **Deliverables:**
  - FastAPI application structure (`raspberry-pi/app/main.py`).
  - Routers: `/api/readings`, `/api/devices`, `/api/ponds`, `/api/forecasts`, `/api/alerts`, `/api/sync`, `/api/health`.
  - Database access layer with SQLite WAL mode and idempotent upserts.
  - Pydantic models with strict aquaculture range validation.
  - Automated unit and integration test suite (`raspberry-pi/tests/`).
- **Verification:** Run pytest against test database; verify sub-50ms ingestion latency and duplicate rejection.

---

### Phase 4: ESP32 Firmware
- **Deliverables:**
  - Complete Arduino C++ source code organized into clean modules:
    - `esp32/src/main.cpp`: Main loop, state machine, deep sleep / timer triggers.
    - `esp32/include/config.h`: Hardware pinouts, default intervals, API routes.
    - `esp32/src/sensor_manager.cpp` & `.h`: Sensor driver interface with simulation mode and real ADC sampling.
    - `esp32/src/offline_queue.cpp` & `.h`: Flash/NVS ring-buffer store-and-forward.
    - `esp32/src/network_client.cpp` & `.h`: Wi-Fi manager and HTTP JSON client.
    - `esp32/src/power_monitor.cpp` & `.h`: Battery voltage divider and INA219 solar current monitor.
  - PlatformIO configuration (`platformio.ini`).
- **Verification:** Compile check or modular syntax review; mock unit tests for circular queue.

---

### Phase 5: QR Provisioning & Device Registration
- **Deliverables:**
  - Administrative QR code generator script for generating printable labels (`scripts/generate_device_qr.py`).
  - Server-side one-time claim token verification with SHA-256 hashing.
  - Mobile scanner parsing and claim API invocation.
- **Verification:** Unit tests verifying valid claim, expired token rejection, and replay prevention.

---

### Phase 6: Local Offline Communication & Synchronization
- **Deliverables:**
  - Setup scripts for Raspberry Pi SoftAP (`hostapd` + `dnsmasq`).
  - Background synchronization worker in FastAPI (`sync_worker.py`).
  - Idempotent batch upload logic with conflict resolution.
- **Verification:** Test sync queue transition from `PENDING` to `SYNCED`.

---

### Phase 7: Machine Learning Pipeline & Validation
- **Deliverables:**
  - Synthetic yet biologically grounded aquaculture dataset generator (`ml/dataset_generator.py`).
  - Training and evaluation pipeline (`ml/train_models.py`):
    - Persistence baseline evaluator.
    - Diurnal 24h baseline evaluator.
    - Random Forest lagged regressor (24h and 48h horizons).
    - Chronological `TimeSeriesSplit` cross-validation.
    - Metrics calculation (MAE, RMSE, MAPE).
  - Deterministic Aquaculture Risk Engine (`ml/risk_engine.py`).
- **Verification:** Execute training script; assert models outperform naive persistence.

---

### Phase 8: Cloud Integration & Security
- **Deliverables:**
  - Supabase client integration for cloud sync.
  - Environment templates (`.env.example`) with strict secret segregation.
- **Verification:** Verify RLS policies and key isolation.

---

### Phase 9: Full Integration, Testing & Documentation
- **Deliverables:**
  - `docs/installation.md`: Step-by-step installation for Windows development and Raspberry Pi deployment.
  - `docs/testing.md`: Complete test plan and validation checklist for the thesis panel.
  - Automated test execution and summary report.
