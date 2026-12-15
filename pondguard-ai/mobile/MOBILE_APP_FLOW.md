# PondGuard AI — Mobile App Flow & Architecture Guide

A simple, comprehensive guide explaining how the **PondGuard AI** mobile application works, how screens connect, and how data travels from pond water sensors to the farmer's hands.

---

## 1. Quick Overview (In Simple Words)

PondGuard AI is designed for fish and crayfish farmers. It answers three vital daily questions:
1. **"Is my pond water safe right now?"** → *Live Monitoring & Safe Range Gauges*
2. **"Will my fish suffocate tonight or tomorrow?"** → *24-Hour AI Predictive Forecasting*
3. **"What specific action must I take?"** → *Farmer Guidance (Aeration, Feeding, Water Treatment)*

The mobile app works **100% offline at the pond site** by talking directly to the Raspberry Pi edge server over local Wi-Fi, while seamlessly syncing to the cloud (Supabase) whenever internet becomes available.

---

## 2. High-Level Architecture Flow

```mermaid
graph TD
    A["🐟 Pond Water Probes<br/>(DO, pH, Ammonia, Temp)"] -->|Analog Signals| B["⚡ ESP32 Sensor Node<br/>(Reads probes every 10s)"]
    B -->|Local Wi-Fi HTTP POST| C["🍓 Raspberry Pi Edge Server<br/>(192.168.1.14:8000)<br/>FastAPI + SQLite + ML Engine"]
    C -->|Local API / WebSocket| D["📱 PondGuard Mobile App<br/>(React Native / Expo)"]
    C -.->|Background Sync when online| E["☁️ Supabase Cloud Database<br/>(Backup & Analytics)"]
    D -.->|Direct Cloud Fallback| E
```

1. **ESP32 Node** collects raw probe voltages, calculates calibrated water parameters, and sends an HTTP POST packet to the Raspberry Pi edge server every 10 seconds.
2. **Raspberry Pi** stores telemetry into a local SQLite database, checks species-specific threshold boundaries, and runs the 24-hour machine learning forecasting model.
3. **Mobile App** pulls live readings and predictive curves from the Pi via local Wi-Fi, alerting the farmer if oxygen is predicted to crash.

---

## 3. Visual Screen Navigation Flow

```mermaid
graph TD
    AUTH["🔑 Auth Screen<br/>(Login / Register / Offline Session)"] --> HOME

    subgraph "Main Bottom Tab Navigation"
        HOME["🏠 Home Dashboard<br/>(Pond Overview, Gauges, Aqua Mascot)"]
        PONDS["🌊 Ponds List<br/>(All registered farm ponds)"]
        DEVICES["📟 Devices List<br/>(ESP32 nodes, signal, battery)"]
        ALERTS["🔔 Alerts & History<br/>(Critical water hazard logs)"]
        PROFILE["⚙️ Settings & Profile<br/>(Language, Gateway IP, Account)"]
    end

    HOME --> LIVE["📊 Live Monitoring Screen<br/>(Real-time circular gauges)"]
    HOME --> FORECAST["🤖 24-Hour AI Forecast<br/>(DO & pH diurnal prediction curves)"]
    HOME --> CHARTS["📈 Historical Charts<br/>(24h / 7d / 30d parameter trends)"]
    HOME --> CALIB["🧪 Sensor Calibration<br/>(2-point pH & DO probe calibration)"]
    HOME --> POWER["☀️ Solar & Power Telemetry<br/>(Battery SoC, charging status)"]
    HOME --> SYNC["🔄 Cloud Sync Status<br/>(Edge SQLite queue vs Cloud)"]
    HOME --> MODEL["🔬 ML Model Performance<br/>(Thesis validation metrics: RMSE/MAE)"]

    PONDS --> WIZARD["➕ Pond Creation Wizard<br/>(Species, dimensions, stocking density)"]
    DEVICES --> QR["📷 QR Scanner Screen<br/>(Scan ESP32 hardware tag)"]
    QR --> PAIR["🔗 Device Pairing Screen<br/>(Assign node to pond & set species)"]
    DEVICES --> CONFIG["🛠️ Device Config Screen<br/>(Wi-Fi credentials & sampling rate)"]
```

---

## 4. Screen-by-Screen Breakdown

### 1. 🔑 Auth Screen (`AuthScreen.tsx`)
* **Purpose**: Authenticates the farmer or technician.
* **How it works**:
  * Tries logging in against the local Raspberry Pi (`/api/auth/login`).
  * If the farmer previously logged in, the app uses **offline session caching** (stored securely in `AsyncStorage`). The farmer can use the app at the farm even without internet.
  * Supports user roles: **Farmer**, **Technician**, or **Researcher**.

### 2. 🏠 Home Screen (`HomeScreen.tsx`)
* **Purpose**: The primary daily control hub.
* **Key Components**:
  * **Pond Selector**: Quick dropdown to toggle between different ponds (e.g., *Macabud Pond*, *Tilapia Pond Alpha*).
  * **Aqua Mascot & Status Badge**: Visual feedback indicating whether water is *Optimal*, *Fair*, or *Critical*.
  * **Real-Time Circular Gauges**:
    * **Dissolved Oxygen (DO)** (mg/L) — 1 decimal place (e.g., `5.2 mg/L`).
    * **pH Level** — 1 decimal place (e.g., `7.4`).
    * **Ammonia (NH3)** (mg/L) — 3 decimal places (e.g., `0.015 mg/L`).
    * **Water Temperature** (°C) — 1 decimal place (e.g., `28.4 °C`).
  * **Quick Navigation Action Cards**: One-tap access to Live Monitoring, 24h AI Forecast, History, Calibration, Power, and Sync.

### 3. 📊 Live Monitoring Screen (`LiveMonitoringScreen.tsx`)
* **Purpose**: Inspect instantaneous telemetry when testing or adjusting aeration.
* **Features**:
  * Large animated radial gauges for DO, pH, Ammonia, and Temperature.
  * Status badges showing if values are within the species' safe tolerance range.
  * Auto-refreshes every 5–10 seconds.

### 4. 🤖 24-Hour AI Forecast Screen (`ForecastDashboardScreen.tsx`)
* **Purpose**: Predicts water quality problems before they happen.
* **Key Features**:
  * **Diurnal Oxygen & pH Curves**: Shows how oxygen will rise during sunny daytime photosynthesis and drop at night due to fish/algae respiration.
  * **Nocturnal Hypoxia Warning**: Highlights the exact hours (e.g., *02:00 AM – 05:00 AM*) when dissolved oxygen is projected to drop below safe biological thresholds (e.g., `< 4.0 mg/L` for Crayfish, `< 3.0 mg/L` for Tilapia).
  * **Confidence Intervals**: Displays 80% and 90% confidence bands ($P_{10}$ to $P_{90}$) so farmers know the prediction certainty.
  * **Farmer Action Advice**: Practical instructions:
    * *Aeration*: "Turn on paddlewheel aerators between 01:00 AM and sunrise."
    * *Feeding*: "Reduce morning feeding by 50% until DO rises above safe threshold."
    * *Water Treatment*: "No lime/water change needed."

### 5. 📈 Historical Charts Screen (`HistoricalChartsScreen.tsx`)
* **Purpose**: Review long-term trends and cyclical patterns.
* **Features**:
  * Time filter tabs: **24 Hours**, **7 Days**, **30 Days**.
  * Parameter selector: DO, pH, Total Ammonia, and Temperature.
  * Minimum, Maximum, and Average statistics for the selected time window.

### 6. 🌊 Ponds Management Screen & Wizard (`PondsListScreen.tsx` & `PondWizardScreen.tsx`)
* **Purpose**: Manage multiple farm ponds and configure biological parameters.
* **Wizard Steps**:
  1. **Basic Info**: Pond name, region/barangay.
  2. **Species Selection**: Choose species (*Tilapia*, *Crayfish/Redclaw*, *Bangus/Milkfish*, *Catfish/Hito*, *Carp*, *Vannamei Shrimp*).
  3. **Polyculture Toggle**: Option to co-culture species (e.g., Tilapia + Crayfish).
  4. **Physical Dimensions**: Surface area ($m^2$), depth ($m$), and water source (groundwater, river, rainwater).
  5. **Stocking Density**: Number of fingerlings/specimens stocked.

### 7. 📟 Devices & Hardware Pairing (`DevicesListScreen.tsx`, `QRScannerScreen.tsx`, `DevicePairingScreen.tsx`)
* **Purpose**: Connect a physical ESP32 node to a pond.
* **Flow**:
  1. Farmer taps **Claim / Pair Device**.
  2. Camera opens in `QRScannerScreen` to scan the QR code sticker on the ESP32 waterproof enclosure.
  3. The QR payload contains `deviceId` and `claimToken`.
  4. `DevicePairingScreen` prompts the farmer to select which pond this node is placed in.
  5. The server associates telemetry from that `deviceId` with the selected pond.

### 8. 🧪 Sensor Calibration Screen (`SensorCalibrationScreen.tsx`)
* **Purpose**: Keep analog probes accurate over time.
* **Supported Procedures**:
  * **pH 2-Point Calibration**: Using Standard Buffer 7.00/6.86 (neutral point) and Buffer 4.01 (acidic slope).
  * **DO 2-Point Calibration**: Using 0.0 mg/L (Zero Oxygen calibration with sodium sulfite) and 100% Saturation (vigorously aerated water).
  * Saves calibration offsets into firmware/server memory.

### 9. ☀️ Solar & Power Telemetry (`PowerTelemetryScreen.tsx`)
* **Purpose**: For off-grid remote pond installations powered by 12V solar panels and LiFePO4 / Lead-Acid batteries.
* **Metrics**:
  * Battery State of Charge (SoC %).
  * Battery Voltage ($V$) and Solar Panel Current ($A$).
  * Estimated operational runtime remaining in cloudy weather.

### 10. 🔄 Cloud Sync Status (`SyncStatusScreen.tsx`)
* **Purpose**: Transparent visibility of the offline-first queue.
* **Metrics**:
  * Total readings recorded on the Raspberry Pi edge database.
  * Records pending upload to Supabase cloud.
  * Manual "Sync Now" button to force cloud upload when connected to the internet.

### 11. 🔬 ML Model Performance Screen (`ModelPerformanceScreen.tsx`)
* **Purpose**: Academic/Thesis verification and transparency.
* **Metrics**:
  * Displays model name (`MultiSpecies_RandomForest_v2`), feature count (60 features), and validation method (*Walk-Forward TimeSeriesSplit*).
  * Live Error Metrics: DO RMSE (`0.382 mg/L`), DO MAE (`0.288 mg/L`), pH RMSE (`0.124`).
  * Explains the biological equations used (e.g., Emerson et al. 1975 for toxic un-ionized ammonia).

### 12. ⚙️ Settings & Profile Screen (`SettingsProfileScreen.tsx`)
* **Purpose**: System configuration and preferences.
* **Features**:
  * **Gateway Server URL**: Lets the user configure the Raspberry Pi IP (defaults to `http://192.168.1.14:8000`) with a built-in "Test & Save Connection" tool.
  * **Language Switcher**: Instant translation between **English**, **Tagalog / Filipino**, and **Cebuano / Bisaya**.
  * User profile details and logout button.

---

## 5. Offline-First Data Strategy

```mermaid
sequenceDiagram
    participant ESP as ESP32 Sensor Node
    participant Pi as Raspberry Pi (Local Edge)
    participant App as Mobile App
    participant Cloud as Supabase Cloud

    ESP->>Pi: 1. POST /api/readings (Every 10s via Wi-Fi)
    Pi->>Pi: 2. Save reading in SQLite (WAL Mode)
    Pi->>Pi: 3. Evaluate species risk & update 24h ML prediction
    App->>Pi: 4. GET /api/forecasts & /api/readings
    Pi-->>App: 5. Return latest real readings + predictions
    App->>App: 6. Cache data in AsyncStorage for instant startup

    alt Internet WAN Connected
        Pi->>Cloud: 7. Background sync pending queue
        Cloud-->>Pi: 8. Sync ACK (Marks records as SYNCED)
    else No Internet at Farm
        Pi->>Pi: Queue remains safe in SQLite (up to 72+ hours)
    end
```

* **Zero Cloud Dependency**: If the cell tower or internet goes down, the entire farm monitoring, alert system, and 24-hour predictive AI continue functioning normally over local Wi-Fi.
* **Automatic Recovery**: The moment internet is restored, the Pi syncs all queued historical logs to the cloud in chronological order without data loss.

---

## 6. Key Thesis Defense / Presentation Talking Points

1. **Why not send data straight to the cloud?**
   * *Answer*: Rural aquaculture ponds in the Philippines frequently suffer from weak 3G/4G cellular signals or frequent power/internet outages. By having a Raspberry Pi at the farm, the farmer always has continuous 24/7 monitoring, automated warnings, and AI predictions even with zero internet.
2. **How does the 24-hour forecast help farmers save money?**
   * *Answer*: Farmers often run heavy paddlewheel aerators all night "just in case", wasting expensive electricity. PondGuard AI predicts the exact hour the oxygen dip will occur, allowing targeted aeration and saving 30–50% in electricity costs while preventing fish kills.
3. **Is the mobile app easy for local farmers to use?**
   * *Answer*: Yes. The app features simple color-coded badges (Green = Safe, Yellow = Warning, Red = Danger), an intuitive mascot guide (*Aqua*), and full multilingual support for Tagalog and Cebuano.
