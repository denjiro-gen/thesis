/**
 * ble_provisioning.cpp — BLE Wi-Fi Provisioning GATT Server
 * ===========================================================
 * Implements a BLE GATT server so a phone/tablet can push Wi-Fi credentials
 * to the ESP32 on first boot without firmware re-flashing.
 *
 * BLE is built into the Espressif Arduino core — no extra lib_deps needed.
 *
 * GATT Layout
 * ───────────
 * Service   4fafc201-1fb5-459e-8fcc-c5c9c331914b
 *   ├─ SSID Write       beb5483e-36e1-4688-b7f5-ea07361b26a8
 *   ├─ Password Write   1c95d5e3-d8f7-413a-bf3d-7a2e5d7be87e
 *   ├─ Server URL Write 91bad492-b950-4226-aa2b-4ede9fa42f59
 *   └─ Status R/Notify  0d563a58-196a-48ce-ace2-dfec91d60551
 */

#include "ble_provisioning.h"

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>      // CCCD descriptor for notifications

// ─── UUID Definitions ─────────────────────────────────────────────────────────

#define PROV_SERVICE_UUID   "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define CHAR_SSID_UUID      "beb5483e-36e1-4688-b7f5-ea07361b26a8"
#define CHAR_PASS_UUID      "1c95d5e3-d8f7-413a-bf3d-7a2e5d7be87e"
#define CHAR_URL_UUID       "91bad492-b950-4226-aa2b-4ede9fa42f59"
#define CHAR_STATUS_UUID    "0d563a58-196a-48ce-ace2-dfec91d60551"

#define BLE_DEVICE_NAME     "PondGuard-ESP32"

// ─── Module-level BLE object pointers ─────────────────────────────────────────

static BLEServer*         _bleServer      = nullptr;
static BLECharacteristic* _charSsid       = nullptr;
static BLECharacteristic* _charPass       = nullptr;
static BLECharacteristic* _charUrl        = nullptr;
static BLECharacteristic* _charStatus     = nullptr;
static bool               _deviceConnected = false;

// ─── Singleton instance (declared extern in header) ───────────────────────────

BleProvisioning bleProvisioning;

// ─── BLE Server Callbacks (connection / disconnection events) ─────────────────

class ProvServerCallbacks : public BLEServerCallbacks {
    void onConnect(BLEServer* pServer) override {
        _deviceConnected = true;
        Serial.println("[BLE] Client connected.");
    }

    void onDisconnect(BLEServer* pServer) override {
        _deviceConnected = false;
        Serial.println("[BLE] Client disconnected — restarting advertising.");
        // Restart advertising so another device can connect
        BLEDevice::startAdvertising();
    }
};

// ─── Write Characteristic Callbacks ──────────────────────────────────────────

/**
 * Generic write-callback base.  Subclasses store the written value to the
 * designated String target and optionally set the credential-received flag.
 */
class SsidWriteCallback : public BLECharacteristicCallbacks {
public:
    explicit SsidWriteCallback(BleProvisioning* prov) : _prov(prov) {}

    void onWrite(BLECharacteristic* pChar) override {
        String val = pChar->getValue().c_str();
        val.trim();
        if (val.length() > 0) {
            _prov->_ssid = val;
            Serial.printf("[BLE] SSID received (%u chars).\n", val.length());
            _checkAndSetReceived();
        }
    }

private:
    BleProvisioning* _prov;

    void _checkAndSetReceived() {
        if (_prov->_ssid.length() > 0 && _prov->_password.length() > 0) {
            _prov->_credReceived = true;
            Serial.println("[BLE] Credentials complete — SSID + Password received.");
        }
    }
};

class PassWriteCallback : public BLECharacteristicCallbacks {
public:
    explicit PassWriteCallback(BleProvisioning* prov) : _prov(prov) {}

    void onWrite(BLECharacteristic* pChar) override {
        String val = pChar->getValue().c_str();
        val.trim();
        if (val.length() > 0) {
            _prov->_password = val;
            Serial.printf("[BLE] Password received (%u chars).\n", val.length());
            _checkAndSetReceived();
        }
    }

private:
    BleProvisioning* _prov;

    void _checkAndSetReceived() {
        if (_prov->_ssid.length() > 0 && _prov->_password.length() > 0) {
            _prov->_credReceived = true;
            Serial.println("[BLE] Credentials complete — SSID + Password received.");
        }
    }
};

class UrlWriteCallback : public BLECharacteristicCallbacks {
public:
    explicit UrlWriteCallback(BleProvisioning* prov) : _prov(prov) {}

    void onWrite(BLECharacteristic* pChar) override {
        String val = pChar->getValue().c_str();
        val.trim();
        if (val.length() > 0) {
            _prov->_serverUrl = val;
            Serial.printf("[BLE] Server URL received: %s\n", val.c_str());
        }
    }

private:
    BleProvisioning* _prov;
};

// ─── Static callback instances (must outlive BLE stack) ───────────────────────

static ProvServerCallbacks* _serverCb  = nullptr;
static SsidWriteCallback*   _ssidCb    = nullptr;
static PassWriteCallback*    _passCb    = nullptr;
static UrlWriteCallback*     _urlCb     = nullptr;

// ─── BleProvisioning Implementation ──────────────────────────────────────────

void BleProvisioning::begin(const String& deviceId) {
    _provMode     = true;
    _credReceived = false;
    _ssid         = "";
    _password     = "";
    _serverUrl    = "";

    Serial.println("[BLE] Initialising BLE provisioning server...");

    // Build device name, optionally appending last 4 hex digits of device ID
    String bleName = BLE_DEVICE_NAME;
    if (deviceId.length() >= 4) {
        bleName += "-" + deviceId.substring(deviceId.length() - 4);
    }

    BLEDevice::init(bleName.c_str());

    // ── Server ───────────────────────────────────────────────────────────────
    _bleServer = BLEDevice::createServer();
    _serverCb  = new ProvServerCallbacks();
    _bleServer->setCallbacks(_serverCb);

    // ── Service ──────────────────────────────────────────────────────────────
    BLEService* pService = _bleServer->createService(PROV_SERVICE_UUID);

    // ── SSID (Write) ─────────────────────────────────────────────────────────
    _charSsid = pService->createCharacteristic(
        CHAR_SSID_UUID,
        BLECharacteristic::PROPERTY_WRITE
    );
    _ssidCb   = new SsidWriteCallback(this);
    _charSsid->setCallbacks(_ssidCb);

    // ── Password (Write) ─────────────────────────────────────────────────────
    _charPass = pService->createCharacteristic(
        CHAR_PASS_UUID,
        BLECharacteristic::PROPERTY_WRITE
    );
    _passCb   = new PassWriteCallback(this);
    _charPass->setCallbacks(_passCb);

    // ── Server URL (Write, optional) ─────────────────────────────────────────
    _charUrl = pService->createCharacteristic(
        CHAR_URL_UUID,
        BLECharacteristic::PROPERTY_WRITE
    );
    _urlCb   = new UrlWriteCallback(this);
    _charUrl->setCallbacks(_urlCb);

    // ── Status (Read + Notify) ────────────────────────────────────────────────
    _charStatus = pService->createCharacteristic(
        CHAR_STATUS_UUID,
        BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY
    );
    // Add CCCD descriptor so clients can subscribe to notifications
    _charStatus->addDescriptor(new BLE2902());
    _charStatus->setValue("IDLE");

    // ── Start service & advertise ─────────────────────────────────────────────
    pService->start();

    BLEAdvertising* pAdv = BLEDevice::getAdvertising();
    pAdv->addServiceUUID(PROV_SERVICE_UUID);
    pAdv->setScanResponse(true);
    // Faster connection interval hints for provisioning UX
    pAdv->setMinPreferred(0x06);
    pAdv->setMaxPreferred(0x12);
    BLEDevice::startAdvertising();

    Serial.printf("[BLE] Advertising as '%s'. Waiting for provisioning client...\n", bleName.c_str());
}

void BleProvisioning::stop() {
    if (!_provMode) return;

    Serial.println("[BLE] Stopping BLE provisioning server...");
    BLEDevice::stopAdvertising();
    BLEDevice::deinit(true);   // true = release BT memory back to heap

    _bleServer  = nullptr;
    _charSsid   = nullptr;
    _charPass   = nullptr;
    _charUrl    = nullptr;
    _charStatus = nullptr;

    // Free callbacks
    delete _serverCb; _serverCb = nullptr;
    delete _ssidCb;   _ssidCb   = nullptr;
    delete _passCb;   _passCb   = nullptr;
    delete _urlCb;    _urlCb    = nullptr;

    _provMode = false;
    Serial.println("[BLE] BLE stopped. Heap freed for Wi-Fi stack.");
}

bool BleProvisioning::isProvisioningMode() const {
    return _provMode;
}

bool BleProvisioning::hasReceivedCredentials() const {
    return _credReceived;
}

String BleProvisioning::getSsid() const {
    return _ssid;
}

String BleProvisioning::getPassword() const {
    return _password;
}

String BleProvisioning::getServerUrl() const {
    return _serverUrl;
}

void BleProvisioning::setStatus(const String& status) {
    if (_charStatus == nullptr) return;
    _charStatus->setValue(status.c_str());
    if (_deviceConnected) {
        _charStatus->notify();
    }
    Serial.printf("[BLE] Status → %s\n", status.c_str());
}

void BleProvisioning::loop() {
    // BLE stack is interrupt/callback driven on ESP32 — nothing to poll here.
    // This hook is reserved for future keep-alive or watchdog logic.
    // Yield to the BLE task (runs on core 0 via FreeRTOS).
    yield();
}
