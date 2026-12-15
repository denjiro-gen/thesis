# PondGuard AI — ESP32 Sensor Node Firmware

## 1. Directory Structure

```
esp32/
  platformio.ini       # PlatformIO build configuration
  include/
    config.h           # Pin definitions, sampling intervals, API keys
    sensor_manager.h   # Sensor abstraction (DO, pH, Ammonia, Temp)
    power_monitor.h    # Battery voltage divider & INA219 solar current monitor
    offline_queue.h    # Circular ring buffer (up to 72 hours store-and-forward)
    network_client.h   # Wi-Fi management and HTTP REST client
  src/
    main.cpp           # Main state loop and sampling scheduler
    sensor_manager.cpp # Sensor drivers & diurnal simulation mode
    power_monitor.cpp  # Battery ADC calculation & solar power calculation
    offline_queue.cpp  # Bounded in-memory / flash ring buffer
    network_client.cpp # REST client to Raspberry Pi :8000
```

---

## 2. Compilation & Flashing Instructions

### Prerequisites
1. Install [VS Code](https://code.visualstudio.com/) with the **PlatformIO IDE** extension.
2. Alternatively, install PlatformIO Core CLI:
   ```bash
   pip install platformio
   ```

### Build & Upload Commands
Connect the ESP32 node via micro-USB to your development workstation:

```bash
cd pondguard-ai/esp32

# Verify and compile firmware
pio run

# Flash to connected ESP32 board
pio run --target upload

# Open Serial Monitor at 115200 baud
pio device monitor --baud 115200
```

---

## 3. Toggling Simulation vs Real Hardware Probes

In `esp32/src/main.cpp`, the subsystems are initialized in `setup()`:

```cpp
// Set to true for lab tests without physical chemical probes (diurnal waveforms)
sensorMgr.begin(true);
powerMon.begin(true);

// Set to false when physical probes (pH, DO, DS18B20) are connected to ADC1 pins
sensorMgr.begin(false);
powerMon.begin(false);
```

When simulation mode is active, the node explicitly sets `"is_simulated": true` in the JSON payload transmitted to the Raspberry Pi.
