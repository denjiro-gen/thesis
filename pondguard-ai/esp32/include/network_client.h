#pragma once

#include <Arduino.h>
#include "offline_queue.h"

enum CommStatus {
    COMM_IDLE,
    COMM_SENT,
    COMM_QUEUED,
    COMM_RETRYING,
    COMM_FAILED
};

class NetworkClient {
public:
    NetworkClient();
    void begin(const char* ssid, const char* password, const char* serverUrl, const char* apiKey,
               const char* backupSsid = nullptr, const char* backupPassword = nullptr);
    bool checkConnection();
    bool sendReading(const QueuedReading& reading);
    int flushQueue(OfflineQueue& queue, int maxBatch = 10);

    bool isConnected() const;
    String getIpAddress() const;
    String getLastSuccessfulUploadTime() const { return _lastSuccessTimestamp; }
    CommStatus getLastStatus() const { return _lastStatus; }
    unsigned long getBackoffSeconds() const { return _currentBackoffMs / 1000; }
    String getActiveUrl() const { return _activeUrl; }
    String discoverGateway();
    bool probeServer(const IPAddress& ip);

private:
    String _ssid;
    String _password;
    String _backupSsid;
    String _backupPass;
    String _serverUrl;
    String _secondaryUrl;
    String _apServerUrl;
    String _activeUrl;
    String _apiKey;

    bool _connected;
    unsigned long _lastReconnectAttempt;
    unsigned long _lastSendAttempt;
    unsigned long _lastScanAttempt;
    unsigned long _currentBackoffMs;
    uint32_t _consecutiveFailures;
    String _lastSuccessTimestamp;
    CommStatus _lastStatus;

    bool postPayload(const String& targetUrl, const String& json);
};
