/**
 * network_client.cpp — Resilient Local Edge Network Client for ESP32
 * Implements:
 * - Multi-URL fallback (Primary LAN IP -> mDNS pondguard.local -> Raspberry Pi AP 192.168.4.1)
 * - Exponential backoff retry logic (2s, 4s, 8s, up to 60s max)
 * - Non-blocking connectivity checks (never halts sensor acquisition)
 * - Status reporting: SENT, QUEUED, RETRYING, FAILED
 */

#include "network_client.h"
#include <WiFi.h>
#include <HTTPClient.h>
#include "config.h"

static const unsigned long INITIAL_BACKOFF_MS = 2000;
static const unsigned long MAX_BACKOFF_MS     = 60000;

NetworkClient::NetworkClient()
    : _connected(false),
      _lastReconnectAttempt(0),
      _lastSendAttempt(0),
      _currentBackoffMs(INITIAL_BACKOFF_MS),
      _consecutiveFailures(0),
      _lastSuccessTimestamp("None"),
      _lastStatus(COMM_IDLE) {}

void NetworkClient::begin(const char* ssid, const char* password, const char* serverUrl, const char* apiKey,
                          const char* backupSsid, const char* backupPassword) {
    _ssid         = ssid;
    _password     = password;
    _backupSsid   = backupSsid   ? backupSsid   : "";
    _backupPass   = backupPassword ? backupPassword : "";
    _serverUrl    = serverUrl;
    _secondaryUrl = "http://john.local:8000/api/readings";       // Raspberry Pi hostname on any Wi-Fi/hotspot
    _apServerUrl  = "http://pondguard.local:8000/api/readings";  // mDNS alias fallback
    _activeUrl    = _serverUrl;
    _apiKey       = apiKey;

    // ── Try primary Wi-Fi first ───────────────────────────────────────────────
    Serial.printf("[WIFI] Connecting to primary: '%s'...\n", _ssid.c_str());
    WiFi.mode(WIFI_STA);
    WiFi.begin(_ssid.c_str(), _password.c_str());

    // Wait up to 15 seconds for primary
    unsigned long t = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - t < 15000UL) {
        delay(500);
        Serial.print(".");
    }
    Serial.println();

    if (WiFi.status() == WL_CONNECTED) {
        Serial.printf("[WIFI] Connected to primary '%s' — IP: %s\n",
                      _ssid.c_str(), WiFi.localIP().toString().c_str());
        _connected = true;
        return;
    }

    // ── Primary failed — try backup ───────────────────────────────────────────
    if (_backupSsid.length() > 0) {
        Serial.printf("[WIFI] Primary failed. Trying backup: '%s'...\n", _backupSsid.c_str());
        WiFi.disconnect(true);
        delay(500);
        WiFi.begin(_backupSsid.c_str(), _backupPass.c_str());

        t = millis();
        while (WiFi.status() != WL_CONNECTED && millis() - t < 15000UL) {
            delay(500);
            Serial.print(".");
        }
        Serial.println();

        if (WiFi.status() == WL_CONNECTED) {
            Serial.printf("[WIFI] Connected to backup '%s' — IP: %s\n",
                          _backupSsid.c_str(), WiFi.localIP().toString().c_str());
            _connected = true;
            return;
        }
    }

    Serial.println("[WIFI] Both primary and backup Wi-Fi failed. Entering offline mode.");
    _connected = false;
}

bool NetworkClient::checkConnection() {
    if (WiFi.status() == WL_CONNECTED) {
        _connected = true;
        return true;
    }

    _connected = false;
    unsigned long now = millis();
    // Non-blocking reconnection check with backoff
    if (now - _lastReconnectAttempt > _currentBackoffMs) {
        _lastReconnectAttempt = now;
        Serial.printf("[WIFI] Attempting reconnect to '%s' (backoff: %lu s)...\n",
                      _ssid.c_str(), _currentBackoffMs / 1000);
        WiFi.reconnect();
    }
    return false;
}

bool NetworkClient::isConnected() const {
    return WiFi.status() == WL_CONNECTED;
}

String NetworkClient::getIpAddress() const {
    return WiFi.localIP().toString();
}

bool NetworkClient::postPayload(const String& targetUrl, const String& json) {
    HTTPClient http;
    http.begin(targetUrl);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", _apiKey);
    http.setTimeout(HTTP_TIMEOUT_MS);

    int httpCode = http.POST(json);
    bool success = (httpCode == 200 || httpCode == 201);

    if (success) {
        String resp = http.getString();
        Serial.printf("[COMM] HTTP %d OK from %s\n", httpCode, targetUrl.c_str());
        Serial.printf("[EDGE AI RESPONSE] %s\n", resp.c_str());
    } else {
        Serial.printf("[COMM] HTTP %d Fail from %s\n", httpCode, targetUrl.c_str());
    }

    http.end();
    return success;
}

bool NetworkClient::sendReading(const QueuedReading& r) {
    if (!isConnected()) {
        _lastStatus = COMM_QUEUED;
        return false;
    }

    unsigned long now = millis();
    // Respect backoff interval if previous transmissions recently failed
    if (_consecutiveFailures > 0 && (now - _lastSendAttempt < _currentBackoffMs)) {
        _lastStatus = COMM_RETRYING;
        Serial.printf("[COMM] STATUS: RETRYING | In backoff cooldown (%lu s remaining)\n",
                      (_currentBackoffMs - (now - _lastSendAttempt)) / 1000);
        return false;
    }

    _lastSendAttempt = now;

    // Build JSON payload
    String json = "{";
    json += "\"id\":\""           + String(r.id)              + "\",";
    json += "\"device_id\":\""    + String(DEVICE_ID_DEFAULT) + "\",";
    json += "\"timestamp\":\""    + String(r.timestamp)       + "\",";
    json += "\"do_mg_l\":"        + String(r.do_mg_l, 2)      + ",";
    json += "\"ph\":"             + String(r.ph, 2)           + ",";
    json += "\"ammonia_mg_l\":"   + String(r.ammonia_mg_l, 3) + ",";
    json += "\"ammonia_type\":\"" + String(r.ammonia_type)    + "\",";
    json += "\"water_temp_c\":"   + String(r.water_temp_c, 1) + ",";
    json += "\"is_simulated\":"   + String(r.is_simulated ? "true" : "false");
    json += "}";

    // 1. Try currently active working URL first
    bool success = postPayload(_activeUrl, json);
    if (!success && _activeUrl != _serverUrl) {
        // Try original primary configured URL
        success = postPayload(_serverUrl, json);
        if (success) _activeUrl = _serverUrl;
    }
    if (!success) {
        // 2. Try Pi mDNS hostname (jay.local — works automatically on mobile hotspot)
        Serial.println("[COMM] Primary IP failed. Trying Pi mDNS: " + _secondaryUrl);
        success = postPayload(_secondaryUrl, json);
        if (success) {
            _activeUrl = _secondaryUrl;
            Serial.println("[COMM] Switched active route to: " + _activeUrl);
        } else {
            // 3. Try secondary mDNS alias
            Serial.println("[COMM] Secondary failed. Trying alias: " + _apServerUrl);
            success = postPayload(_apServerUrl, json);
            if (success) {
                _activeUrl = _apServerUrl;
                Serial.println("[COMM] Switched active route to: " + _activeUrl);
            }
        }
    }

    if (success) {
        _consecutiveFailures = 0;
        _currentBackoffMs = INITIAL_BACKOFF_MS;
        _lastSuccessTimestamp = String(r.timestamp);
        _lastStatus = COMM_SENT;
        Serial.printf("[COMM] STATUS: SENT | ID: %s | Uploaded: %s\n", r.id, r.timestamp);
        return true;
    } else {
        _consecutiveFailures++;
        _currentBackoffMs = min(_currentBackoffMs * 2, MAX_BACKOFF_MS);
        _lastStatus = COMM_FAILED;
        Serial.printf("[COMM] STATUS: FAILED | Failures: %u | Next backoff: %lu s\n",
                      (unsigned)_consecutiveFailures, _currentBackoffMs / 1000);
        return false;
    }
}

int NetworkClient::flushQueue(OfflineQueue& queue, int maxBatch) {
    if (!isConnected() || queue.isEmpty()) return 0;

    int sentCount = 0;
    while (!queue.isEmpty() && sentCount < maxBatch) {
        QueuedReading r;
        if (!queue.peek(r)) break;

        if (sendReading(r)) {
            queue.dequeue();
            sentCount++;
            delay(40); // brief yield between packets to avoid saturating local link
        } else {
            // Target server still unreachable — preserve remaining records
            break;
        }
    }
    return sentCount;
}
