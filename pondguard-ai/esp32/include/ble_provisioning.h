#pragma once
#include <Arduino.h>

/**
 * ble_provisioning.h — BLE Wi-Fi Provisioning for PondGuard AI ESP32
 * =====================================================================
 * Implements a BLE GATT server that allows a mobile app or BLE client
 * to send Wi-Fi credentials (SSID, Password) and an optional server URL
 * to the ESP32 on first boot, avoiding hardcoded credentials.
 *
 * UUIDs (randomly generated, stable across firmware versions):
 *   Service:    4fafc201-1fb5-459e-8fcc-c5c9c331914b
 *   SSID:       beb5483e-36e1-4688-b7f5-ea07361b26a8  (Write)
 *   Password:   1c95d5e3-d8f7-413a-bf3d-7a2e5d7be87e  (Write)
 *   Server URL: 91bad492-b950-4226-aa2b-4ede9fa42f59  (Write)
 *   Status:     0d563a58-196a-48ce-ace2-dfec91d60551  (Read/Notify)
 */

class BleProvisioning {
public:
    /** Start BLE advertising and GATT server. Call once in setup(). */
    void begin(const String& deviceId);

    /** Stop BLE, free resources, turn off radio. Call after credentials saved. */
    void stop();

    /** Returns true while in BLE provisioning mode (before stop() is called). */
    bool isProvisioningMode() const;

    /** Returns true once both SSID and Password have been written by a BLE client. */
    bool hasReceivedCredentials() const;

    /** Accessors for received credentials. */
    String getSsid()      const;
    String getPassword()  const;
    String getServerUrl() const;

    /**
     * Push a human-readable status string to the BLE Status characteristic.
     * Clients subscribed to notifications will receive the update.
     * Example values: "PROVISIONING", "CONNECTING", "CONNECTED", "FAILED"
     */
    void setStatus(const String& status);

    /** Must be called in Arduino loop() while provisioning is active. */
    void loop();

    // Internal fields accessed by BLE callbacks
    bool   _provMode     = false;
    bool   _credReceived = false;
    String _ssid;
    String _password;
    String _serverUrl;
};

/** Singleton instance — included by main.cpp */
extern BleProvisioning bleProvisioning;
