/**
 * main.cpp — PondGuard AI ESP32 Sensor Node
 * ===========================================
 * Thesis: Predictive Water Quality Monitoring in Aquaculture Ponds
 *
 * Sensors: pH (analog PH-4502C), Dissolved Oxygen (DFRobot Galvanic DO V1.0), Ammonia (MQ-137 Gas)
 * Target species: Crayfish (Cherax quadricarinatus), Tilapia (Oreochromis niloticus)
 *
 * Features:
 *   - Factory eFuse calibrated ADC (analogReadMilliVolts)
 *   - Interactive Serial calibration menu (type HELP in serial monitor)
 *   - LittleFS persistent offline queue with deduplication
 *   - Live NTP synchronization with ISO-8601 timestamps
 */

#include <Arduino.h>
#include "config.h"
#include "sensor_manager.h"
#include "offline_queue.h"
#include "network_client.h"
#include <WiFi.h>
#include <Preferences.h>
#include <time.h>

// ─── Subsystems ──────────────────────────────────────────────────────────────
SensorManager sensorMgr;
OfflineQueue  offlineQueue(OFFLINE_QUEUE_MAX_SIZE);
NetworkClient netClient;

// ─── Timing & Sequence ───────────────────────────────────────────────────────
static unsigned long lastSampleMs = 0;
static const unsigned long SAMPLE_INTERVAL_MS = DEFAULT_SAMPLE_INTERVAL_SEC * 1000UL;
static uint32_t readingSeq = 0;
static bool ntpSynced = false;

// ─── NTP Timestamp ───────────────────────────────────────────────────────────

String buildTimestamp() {
    char buf[30];
    if (ntpSynced) {
        time_t now;
        struct tm t;
        time(&now);
        gmtime_r(&now, &t);
        snprintf(buf, sizeof(buf), "%04d-%02d-%02dT%02d:%02d:%02dZ",
                 t.tm_year + 1900, t.tm_mon + 1, t.tm_mday,
                 t.tm_hour, t.tm_min, t.tm_sec);
    } else {
        uint32_t sec = millis() / 1000;
        snprintf(buf, sizeof(buf), "2026-01-01T%02u:%02u:%02uZ",
                 (sec / 3600) % 24, (sec / 60) % 60, sec % 60);
    }
    return String(buf);
}

void syncNTP() {
    Serial.println("[NTP] Syncing edge clock...");
    configTime(0, 0, NTP_SERVER_1, NTP_SERVER_2);

    for (int i = 0; i < 6; i++) {
        delay(400);
        time_t now = 0;
        struct tm t;
        time(&now);
        gmtime_r(&now, &t);
        if (t.tm_year > 70) {
            ntpSynced = true;
            char buf[30];
            strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &t);
            Serial.printf("[NTP] Synced: %s\n", buf);
            return;
        }
    }
    Serial.println("[NTP] Network NTP unreachable — using uptime timestamp.");
}

// ─── Interactive Serial Calibration Commands ─────────────────────────────────

void handleSerialCommands() {
    if (!Serial.available()) return;
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    cmd.toUpperCase();
    if (cmd.length() == 0) return;

    Serial.printf("\n>>> Command Received: %s\n", cmd.c_str());

    if (cmd == "HELP") {
        Serial.println("=================================================");
        Serial.println("PondGuard AI — Live Calibration & Diagnostic Commands:");
        Serial.println("  CAL DO_AIR      : Calibrate DO in open air (100% saturation)");
        Serial.println("  CAL DO_ZERO     : Calibrate DO in 0 mg/L solution");
        Serial.println("  CAL PH7         : Calibrate pH in 7.00 buffer");
        Serial.println("  CAL PH4         : Calibrate pH in 4.01 buffer");
        Serial.println("  CAL STATUS      : Show stored calibration coefficients");
        Serial.println("  CAL RESET       : Reset calibration to factory defaults");
        Serial.println("  READ            : Instant raw ADC & mV diagnostic reading");
        Serial.println("  PROVISION_RESET : Clear custom Wi-Fi in NVS; reboot to default Wi-Fi");
        Serial.println("=================================================");
    }
    else if (cmd == "CAL DO_AIR") {
        Serial.println("[CAL] Reading DO probe in open air (stabilizing)...");
        sensorMgr.calibrateDoAir();
    }
    else if (cmd == "CAL DO_ZERO") {
        Serial.println("[CAL] Reading DO probe in 0 mg/L zero-oxygen solution...");
        sensorMgr.calibrateDoZero();
    }
    else if (cmd == "CAL PH7") {
        Serial.println("[CAL] Reading pH probe in pH 7.00 buffer...");
        sensorMgr.calibratePhNeutral();
    }
    else if (cmd == "CAL PH4") {
        Serial.println("[CAL] Reading pH probe in pH 4.01 buffer...");
        sensorMgr.calibratePhAcid();
    }
    else if (cmd == "CAL STATUS") {
        sensorMgr.printCalibrationReport();
    }
    else if (cmd == "CAL RESET") {
        sensorMgr.resetCalibrationDefaults();
    }
    else if (cmd == "READ") {
        SensorReading sr = sensorMgr.acquireAll();
        Serial.printf("[DIAG] DO: Raw ADC=%u, %.1f mV -> %.2f mg/L\n", sr.raw_adc_do, sr.raw_mv_do, sr.do_mg_l);
        Serial.printf("[DIAG] pH: Raw ADC=%u, %.1f mV -> %.2f pH\n", sr.raw_adc_ph, sr.raw_mv_ph, sr.ph);
        Serial.printf("[DIAG] Gas: Raw ADC=%u, %.1f mV -> %.3f V\n", sr.raw_adc_nh3, sr.raw_mv_nh3, sr.ammonia_mg_l);
    }
    else if (cmd == "PROVISION_RESET") {
        Preferences prefs;
        prefs.begin("pondguard", false);
        prefs.clear();
        prefs.end();
        Serial.println("[CONFIG] NVS credentials cleared. Rebooting to default Wi-Fi networks...");
        delay(500);
        ESP.restart();
    }
    else {
        Serial.println("Unknown command. Type HELP for calibration instructions.");
    }
    Serial.println();
}

// ─── Setup ───────────────────────────────────────────────────────────────────

void setup() {
    Serial.begin(115200);
    delay(600);

    // Initialize Hardware Serial 2 (GPIO 16=RX, GPIO 17=TX) for Raspberry Pi co-processor link
    Serial2.begin(UART_BAUD_RATE, SERIAL_8N1, PIN_UART_RX, PIN_UART_TX);

    Serial.println("\n==================================================");
    Serial.println("PondGuard AI — ESP32 Edge Sensor Node v" FIRMWARE_VERSION);
    Serial.println("Calibrated Telemetry: DFRobot DO | PH-4502C | MQ-137 Gas");
    Serial.println("Device ID: " DEVICE_ID_DEFAULT);
    Serial.printf("UART2 Direct Link: RX=GPIO%d, TX=GPIO%d @ %d baud\n", PIN_UART_RX, PIN_UART_TX, UART_BAUD_RATE);
    Serial.println("Type 'HELP' in Serial Monitor for Calibration Menu");
    Serial.println("==================================================");

    pinMode(PIN_LED_STATUS, OUTPUT);
    digitalWrite(PIN_LED_STATUS, LOW);

    // 1. Mount LittleFS Persistent Queue (survives brownouts/reboots)
    offlineQueue.begin(true);
    Serial.printf("[STORAGE] LittleFS Status: %s | Pending Queue: %u readings\n",
                  offlineQueue.isLittleFSActive() ? "ACTIVE (Flash Persistent)" : "RAM ONLY",
                  (unsigned)offlineQueue.size());

    // 2. Initialize Sensors (Real ADC Probes with eFuse factory calibration)
    bool simMode = (SIMULATION_MODE_DEFAULT == 1);
    sensorMgr.begin(simMode);

    // ── 3. Communication Link Setup ──────────────────────────────────────────
#if UART_ONLY_MODE
    WiFi.mode(WIFI_OFF);
    Serial.println("[COMM] UART-Only mode active (Wi-Fi radio OFF — zero HTTP timeouts, max battery life).");
#else
    String wifiSsid    = DEFAULT_WIFI_SSID;
    String wifiPass    = DEFAULT_WIFI_PASS;
    String serverUrl   = DEFAULT_SERVER_URL;

    // Check NVS for custom overrides (optional)
    {
        Preferences prefs;
        if (prefs.begin("pondguard", true)) {   // true = read-only
            String nvsSsid = prefs.getString("wifi_ssid", "");
            String nvsPass = prefs.getString("wifi_pass", "");
            String nvsUrl  = prefs.getString("server_url", "");
            prefs.end();

            if (nvsSsid.length() > 0 && nvsPass.length() > 0) {
                wifiSsid  = nvsSsid;
                wifiPass  = nvsPass;
                if (nvsUrl.length() > 0) serverUrl = nvsUrl;
                Serial.printf("[WIFI] Custom NVS credentials loaded. SSID: %s | Server: %s\n",
                              wifiSsid.c_str(), serverUrl.c_str());
            } else {
                Serial.printf("[WIFI] Connecting to configured Wi-Fi: '%s' (Backup: '%s')\n",
                              DEFAULT_WIFI_SSID, BACKUP_WIFI_SSID);
            }
        } else {
            Serial.printf("[WIFI] Connecting to configured Wi-Fi: '%s' (Backup: '%s')\n",
                          DEFAULT_WIFI_SSID, BACKUP_WIFI_SSID);
        }
    }

    // Connect to farm Wi-Fi with automatic backup fallback built-in
    netClient.begin(wifiSsid.c_str(), wifiPass.c_str(), serverUrl.c_str(), DEVICE_API_KEY_DEFAULT,
                    BACKUP_WIFI_SSID, BACKUP_WIFI_PASS);

    // Initial NTP Time Sync if online
    if (netClient.isConnected()) {
        syncNTP();
    } else {
        Serial.println("[WIFI] Offline mode active — sensor measurements will buffer locally.");
    }
#endif

    Serial.println("[READY] Telemetry acquisition active. Enter 'HELP' for calibration commands.\n");
}

// ─── Loop ────────────────────────────────────────────────────────────────────

void loop() {
    // Process interactive user calibration commands over Serial (e.g. CAL DO_AIR)
    handleSerialCommands();

#if !UART_ONLY_MODE
    // Non-blocking WiFi & route verification
    netClient.checkConnection();

    // Re-sync NTP once as soon as WiFi becomes available (e.g. if router was down at boot)
    if (!ntpSynced && netClient.isConnected()) {
        syncNTP();
    }
#endif
    unsigned long now = millis();
    if (now - lastSampleMs >= SAMPLE_INTERVAL_MS || lastSampleMs == 0) {
        lastSampleMs = now;
        readingSeq++;

        digitalWrite(PIN_LED_STATUS, HIGH);
        Serial.printf("─── Telemetry Cycle #%u ─────────────────────────\n", readingSeq);

        // 1. Read sensors using eFuse factory calibrated millivolts
        SensorReading sr = sensorMgr.acquireAll();

        // Print raw hardware diagnostics
        Serial.printf("[RAW ADC] DO(Pin34): %u counts (%.1f mV) | pH(Pin32): %u counts (%.1f mV) | Gas(Pin33): %u counts (%.1f mV)\n",
                      sr.raw_adc_do, sr.raw_mv_do,
                      sr.raw_adc_ph, sr.raw_mv_ph,
                      sr.raw_adc_nh3, sr.raw_mv_nh3);

        // Print calibrated water parameters
        Serial.printf("[SENSOR] DO: %.2f mg/L (%s) | pH: %.2f (%s) | Headspace Gas: %.3f V (%s) | Temp: %.1f °C | Valid: %s\n",
                      sr.do_mg_l, sr.do_cal_status.c_str(),
                      sr.ph, sr.ph_cal_status.c_str(),
                      sr.ammonia_mg_l, sr.ammonia_type.c_str(),
                      sr.water_temp_c,
                      sr.is_valid ? "YES" : "NO");

        if (!sr.is_valid && sr.error_message.length() > 0) {
            Serial.printf("[DIAGNOSTIC NOTICE] %s\n", sr.error_message.c_str());
        }

        // 2. Build unique reading record with session token for deduplication
        QueuedReading qr;
        static uint32_t bootSessionId = 0;
        if (bootSessionId == 0) {
            bootSessionId = (esp_random() ^ (uint32_t)micros()) & 0xFFFF;
            if (bootSessionId == 0) bootSessionId = 1;
        }
        snprintf(qr.id, sizeof(qr.id), "esp-%04X-%08X-%04X",
                 (uint16_t)bootSessionId,
                 (uint32_t)(ESP.getEfuseMac() & 0xFFFFFFFF),
                 (uint16_t)(readingSeq & 0xFFFF));

        String ts = buildTimestamp();
        strncpy(qr.timestamp, ts.c_str(), sizeof(qr.timestamp) - 1);
        qr.timestamp[sizeof(qr.timestamp) - 1] = '\0';

        qr.do_mg_l      = sr.do_mg_l;
        qr.ph           = sr.ph;
        qr.ammonia_mg_l = sr.ammonia_mg_l;
        strncpy(qr.ammonia_type, sr.ammonia_type.c_str(), sizeof(qr.ammonia_type) - 1);
        qr.ammonia_type[sizeof(qr.ammonia_type) - 1] = '\0';
        qr.water_temp_c = sr.water_temp_c;
        qr.is_simulated = sr.is_simulated;

        // Direct Hardware UART2 transmission to Raspberry Pi (GPIO 17 TX)
        String uartJson = "{";
        uartJson += "\"id\":\""           + String(qr.id)              + "\",";
        uartJson += "\"device_id\":\""    + String(DEVICE_ID_DEFAULT)  + "\",";
        uartJson += "\"timestamp\":\""    + String(qr.timestamp)       + "\",";
        uartJson += "\"do_mg_l\":"        + String(qr.do_mg_l, 2)      + ",";
        uartJson += "\"ph\":"             + String(qr.ph, 2)           + ",";
        uartJson += "\"ammonia_mg_l\":"   + String(qr.ammonia_mg_l, 3) + ",";
        uartJson += "\"ammonia_type\":\"" + String(qr.ammonia_type)    + "\",";
        uartJson += "\"water_temp_c\":"   + String(qr.water_temp_c, 1) + ",";
        uartJson += "\"is_simulated\":"   + String(qr.is_simulated ? "true" : "false");
        uartJson += "}";
        Serial2.println(uartJson);
        Serial.println(uartJson);  // Also emit JSON over USB Serial (/dev/ttyUSB0) for plug-and-play USB link
        Serial.printf("[UART2] Emitted JSON to Raspberry Pi (GPIO 17 + USB): %s\n", qr.id);

#if UART_ONLY_MODE
        Serial.printf("[COMM] STATUS: SENT VIA UART | Cycle Interval: %d s\n", DEFAULT_SAMPLE_INTERVAL_SEC);
#else
        // 3. Transmit via Wi-Fi or buffer offline
        if (netClient.isConnected()) {
            Serial.printf("[COMM] Transmitting reading (%s)...\n", qr.id);
            bool sent = netClient.sendReading(qr);
            if (sent) {
                Serial.printf("[COMM] STATUS: SENT | Last Upload: %s\n", netClient.getLastSuccessfulUploadTime().c_str());
                // Reconnection recovery: Flush persistent LittleFS queue in controlled batches
                if (!offlineQueue.isEmpty()) {
                    Serial.printf("[QUEUE] Reconnection recovery active. Flushing buffered readings...\n");
                    int flushed = netClient.flushQueue(offlineQueue, 8);
                    Serial.printf("[QUEUE] Flushed %d buffered readings. Remaining in queue: %u\n",
                                  flushed, (unsigned)offlineQueue.size());
                }
            } else {
                Serial.println("[COMM] STATUS: FAILED -> Buffering reading to LittleFS persistent queue.");
                offlineQueue.enqueue(qr);
            }
        } else {
            offlineQueue.enqueue(qr);
            Serial.printf("[COMM] STATUS: QUEUED (Offline) | Buffer: %u/%u | Flash Persisted: %s\n",
                          (unsigned)offlineQueue.size(), (unsigned)OFFLINE_QUEUE_MAX_SIZE,
                          offlineQueue.isLittleFSActive() ? "YES" : "NO");
        }

        // Summary status output
        Serial.printf("[STATUS] Last Upload: %s | Pending Queue: %u | Backoff: %lu s\n",
                      netClient.getLastSuccessfulUploadTime().c_str(),
                      (unsigned)offlineQueue.size(),
                      netClient.getBackoffSeconds());
#endif

        digitalWrite(PIN_LED_STATUS, LOW);
        Serial.println();
    }

    delay(50);
}
