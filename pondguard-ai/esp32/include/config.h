#pragma once

#include <Arduino.h>

// ============================================================================
// DEVICE IDENTITY & BUILD REVISION
// ============================================================================
#define DEVICE_ID_DEFAULT       "PG-DEV-8F2A109B"
#define HARDWARE_REVISION       "ESP32-V1.2"
#define FIRMWARE_VERSION        "1.0.4"
#define DEVICE_API_KEY_DEFAULT  "pg-secret-esp32-edge-key-2026"

// ============================================================================
// SENSOR GPIO ASSIGNMENTS (ADC1 ONLY — ADC2 is disabled while Wi-Fi is on)
// ============================================================================
#define PIN_DO_ANALOG           34  // ADC1_CH6 — Dissolved Oxygen probe
#define PIN_PH_ANALOG           32  // ADC1_CH4 — pH Meter analog output
#define PIN_AMMONIA_ANALOG      33  // ADC1_CH5 — Ammonia ISE analog output

// ============================================================================
// HARDWARE UART2 TO RASPBERRY PI (CO-PROCESSOR SERIAL LINK)
// ============================================================================
#define PIN_UART_TX             17  // ESP32 TX2 -> Raspberry Pi RXD (GPIO 15)
#define PIN_UART_RX             16  // ESP32 RX2 <- Raspberry Pi TXD (GPIO 14)
#define UART_BAUD_RATE          115200
#define UART_ONLY_MODE          1   // 1 = Pure offline UART to Pi (no Wi-Fi/HTTP timeouts), 0 = Dual UART + Wi-Fi HTTP

// Status LED (onboard LED on most ESP32 dev boards)
#define PIN_LED_STATUS          2

// ============================================================================
// NETWORK & SERVER
// ============================================================================
// Primary Wi-Fi (used first on every boot)
#define DEFAULT_WIFI_SSID       "CANO- WiFI 2G"
#define DEFAULT_WIFI_PASS       "%12345$sherylcano1k?"

// Backup Wi-Fi (tried automatically if primary fails after 15 seconds)
#define BACKUP_WIFI_SSID        "Redmi 15"
#define BACKUP_WIFI_PASS        "jayskie025"

#define DEFAULT_SERVER_URL      "http://192.168.1.11:8000/api/readings"  // Raspberry Pi IP

// ============================================================================
// NTP TIME SYNCHRONIZATION
// ============================================================================
#define NTP_SERVER_1  "pool.ntp.org"
#define NTP_SERVER_2  "time.google.com"

// ============================================================================
// TIMING & QUEUE
// ============================================================================
#define DEFAULT_SAMPLE_INTERVAL_SEC  10
#define OFFLINE_QUEUE_MAX_SIZE       120   // In-RAM circular queue capacity (backed by LittleFS flash)
#define HTTP_TIMEOUT_MS              5000

// ============================================================================
// SIMULATION MODE
// Set to 1 in platformio.ini for testing without real sensors connected.
// Set to 0 when your pH/DO/Ammonia probes are physically wired in.
// ============================================================================
#ifndef SIMULATION_MODE_DEFAULT
  #define SIMULATION_MODE_DEFAULT 0
#endif
