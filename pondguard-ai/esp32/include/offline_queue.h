#pragma once

#include <Arduino.h>
#include <LittleFS.h>

// Queued reading — essential sensor telemetry and unique deduplication identifier
struct QueuedReading {
    char  id[37];             // Unique deduplication ID (e.g. esp-A1B2-C3D4E5F6-0001)
    char  timestamp[25];      // ISO-8601 UTC timestamp string
    float do_mg_l;
    float ph;
    float ammonia_mg_l;
    char  ammonia_type[16];   // "TAN"
    float water_temp_c;       // Temperature for Emerson calculation
    bool  is_simulated;
};

class OfflineQueue {
public:
    OfflineQueue(size_t capacity = 100);
    ~OfflineQueue();

    bool begin(bool formatIfFailed = true);
    bool enqueue(const QueuedReading& reading);
    bool peek(QueuedReading& reading);
    bool dequeue();

    size_t size() const;
    bool isEmpty() const;
    bool isFull() const;
    void clear();

    bool isLittleFSActive() const { return _fsActive; }

private:
    QueuedReading* _buffer;
    size_t _capacity;
    size_t _head;
    size_t _tail;
    size_t _count;
    bool   _fsActive;

    void appendToFlash(const QueuedReading& r);
    void rewriteFlash();
    void loadFromFlash();
};
