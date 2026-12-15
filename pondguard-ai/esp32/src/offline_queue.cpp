#include "offline_queue.h"

static const char* QUEUE_FILE_PATH = "/offline_queue.dat";

OfflineQueue::OfflineQueue(size_t capacity)
    : _buffer(nullptr), _capacity(capacity), _head(0), _tail(0), _count(0), _fsActive(false) {
}

OfflineQueue::~OfflineQueue() {
    if (_buffer) {
        delete[] _buffer;
        _buffer = nullptr;
    }
}

bool OfflineQueue::begin(bool formatIfFailed) {
    if (!_buffer && _capacity > 0) {
        _buffer = new (std::nothrow) QueuedReading[_capacity];
        if (!_buffer) {
            _capacity = 40;
            _buffer = new (std::nothrow) QueuedReading[_capacity];
        }
    }
    _fsActive = LittleFS.begin(formatIfFailed);
    if (_fsActive) {
        Serial.println("[QUEUE] LittleFS mounted successfully. Checking persistent queue...");
        loadFromFlash();
    } else {
        Serial.println("[QUEUE] Warning: LittleFS mount failed. Operating in RAM-only queue.");
    }
    return _fsActive;
}

void OfflineQueue::loadFromFlash() {
    if (!_fsActive || !LittleFS.exists(QUEUE_FILE_PATH)) return;

    File f = LittleFS.open(QUEUE_FILE_PATH, "r");
    if (!f) return;

    size_t loaded = 0;
    QueuedReading r;
    while (f.read((uint8_t*)&r, sizeof(QueuedReading)) == sizeof(QueuedReading)) {
        if (_count < _capacity) {
            _buffer[_head] = r;
            _head = (_head + 1) % _capacity;
            _count++;
            loaded++;
        }
    }
    f.close();

    if (loaded > 0) {
        Serial.printf("[QUEUE] Restored %u offline readings from LittleFS flash storage.\n", (unsigned)loaded);
    }
}

void OfflineQueue::appendToFlash(const QueuedReading& r) {
    if (!_fsActive) return;
    File f = LittleFS.open(QUEUE_FILE_PATH, "a");
    if (f) {
        f.write((const uint8_t*)&r, sizeof(QueuedReading));
        f.close();
    }
}

void OfflineQueue::rewriteFlash() {
    if (!_fsActive || !_buffer) return;

    if (_count == 0) {
        LittleFS.remove(QUEUE_FILE_PATH);
        return;
    }

    File f = LittleFS.open(QUEUE_FILE_PATH, "w");
    if (!f) return;

    size_t curr = _tail;
    for (size_t i = 0; i < _count; i++) {
        f.write((const uint8_t*)&_buffer[curr], sizeof(QueuedReading));
        curr = (curr + 1) % _capacity;
    }
    f.close();
}

bool OfflineQueue::enqueue(const QueuedReading& reading) {
    if (!_buffer) return false;
    if (isFull()) {
        // Drop oldest record (ring buffer overwrites tail) to prioritize recent telemetry
        _tail = (_tail + 1) % _capacity;
        _count--;
    }

    _buffer[_head] = reading;
    _head = (_head + 1) % _capacity;
    _count++;

    appendToFlash(reading);
    return true;
}

bool OfflineQueue::peek(QueuedReading& reading) {
    if (!_buffer || isEmpty()) return false;
    reading = _buffer[_tail];
    return true;
}

bool OfflineQueue::dequeue() {
    if (isEmpty()) return false;
    _tail = (_tail + 1) % _capacity;
    _count--;
    rewriteFlash();
    return true;
}

size_t OfflineQueue::size() const {
    return _count;
}

bool OfflineQueue::isEmpty() const {
    return _count == 0;
}

bool OfflineQueue::isFull() const {
    return _count >= _capacity;
}

void OfflineQueue::clear() {
    _head = 0;
    _tail = 0;
    _count = 0;
    if (_fsActive) {
        LittleFS.remove(QUEUE_FILE_PATH);
    }
}
