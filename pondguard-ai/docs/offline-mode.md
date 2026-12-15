# PondGuard AI — Offline-First Architecture & Network Topologies

## 1. Design Philosophy

In aquaculture installations in developing nations and rural coastal provinces, electrical grids and broadband cellular connections are notoriously unreliable. A monitoring system that relies on constant cloud connectivity will fail at the most dangerous moments (e.g. during tropical storms or overnight blackouts when dissolved oxygen depletion hits lethal levels).

**PondGuard AI is built from the ground up as an offline-first system:**
1. **Edge-Autonomous Sensing:** The ESP32 node samples and stores readings locally, even if the Raspberry Pi or Wi-Fi router is offline.
2. **Local Edge Server:** The Raspberry Pi hosts an autonomous SQLite database, FastAPI REST service, and ML inference engine that operate with zero internet access.
3. **Local Hazard Detection:** Alert evaluation is executed directly on the Raspberry Pi; acoustic alarms or local push notifications trigger without cloud mediation.
4. **Idempotent Store-and-Forward:** Reconnection events do not duplicate, erase, or scramble chronological sensor readings.

---

## 2. Supported Network Topologies

```
TOPOLOGY A: Shared Local Router / Existing LAN
+----------------+       +-------------------+       +-----------------------+
|  ESP32 Node    |       | Mobile Phone      |       |  Raspberry Pi Server  |
|  192.168.1.105 |       | 192.168.1.102     |       |  192.168.1.50         |
+--------+-------+       +---------+---------+       +-----------+-----------+
         |                         |                             |
         +-------------------------+-----------------------------+
                                   |
                         [Local Farm Wi-Fi Router]
                         (Internet WAN optional)
```

```
TOPOLOGY B: Raspberry Pi Autonomous SoftAP (No External Router)
+----------------+       +-------------------+
|  ESP32 Node    |       | Mobile Phone      |
|  192.168.4.20  |       | 192.168.4.15      |
+--------+-------+       +---------+---------+
         \                         /
          \  Wi-Fi SSID: "PondGuard-Edge"
           \ Password: Protected WPA2
            \                     /
       +-------------------------------+
       | Raspberry Pi 4 Edge Gateway   |
       | IP: 192.168.4.1 (hostapd)     |
       | DHCP / DNS: dnsmasq           |
       | FastAPI Server (:8000)        |
       +-------------------------------+
```

### Topology A: Shared Router
- Applicable when the farm has an existing Wi-Fi router or switch.
- Devices obtain DHCP leases from the router (e.g., subnet `192.168.1.0/24`).
- Mobile app discovers the Pi via mDNS (`http://pondguard.local:8000`) or subnet discovery.

### Topology B: Raspberry Pi SoftAP (Field / Off-Grid Deployments)
- Raspberry Pi operates `hostapd` and `dnsmasq`, broadcasting SSID `PondGuard-Gateway-<XXXX>` on channel 6.
- The Pi assigns static IP `192.168.4.1` to its `wlan0` interface and serves DHCP leases (`192.168.4.10` to `192.168.4.50`).
- The ESP32 and farmer's smartphone connect directly to the Pi's Wi-Fi network.
- **The Pi never assumes internet access exists simply because Wi-Fi is linked.**

---

## 3. Store-and-Forward Queue on ESP32

When the ESP32 encounters a connection timeout or HTTP error when posting to the Raspberry Pi:
1. The reading is encoded as a compact binary or JSON record and appended to the **Offline Flash Buffer** (`/spiffs/readings_queue.dat` or EEPROM/NVS).
2. The buffer is organized as a bounded ring buffer with a capacity of **864 records** (equivalent to 72 hours of 5-minute sampling).
3. If memory fills up, oldest unconfirmed records are flagged to avoid crashing, but recent data is prioritized.
4. When Wi-Fi connectivity to the Pi is restored:
   - The ESP32 initiates batch retransmission in chronologically ordered chunks of 10 readings.
   - The Pi validates and confirms the batch.
   - The ESP32 advances its head pointer and deletes confirmed records.

---

## 4. SQLite Persistence & Resilience on Raspberry Pi

To survive power cuts and sudden reboot cycles without database corruption:
1. **Write-Ahead Logging (WAL Mode):**
   ```sql
   PRAGMA journal_mode = WAL;
   PRAGMA synchronous = NORMAL;
   PRAGMA busy_timeout = 5000;
   ```
2. **Idempotent Ingestion:**
   Readings are keyed by `(device_id, timestamp)` with a unique constraint. If the ESP32 re-sends a reading due to an interrupted ACK, SQLite performs:
   ```sql
   INSERT INTO readings (...) VALUES (...)
   ON CONFLICT(device_id, timestamp) DO NOTHING;
   ```
3. **Sync Tracking:**
   Every row maintains a `sync_status` field (`PENDING`, `SYNCED`, `CONFLICT`).

---

## 5. Bidirectional Cloud Synchronization Engine

When internet connectivity is restored to the Raspberry Pi:
1. The **Background Sync Worker** detects WAN reachability by checking DNS resolution to Supabase endpoints.
2. **Upstream Sync (Pi -> Cloud):**
   - Pi queries `SELECT * FROM readings WHERE sync_status = 'PENDING' ORDER BY timestamp ASC LIMIT 100`.
   - Sends batch upsert payload to Supabase REST endpoint via HTTPS.
   - Upon HTTP 200/201 response, marks local rows as `sync_status = 'SYNCED'`.
3. **Downstream Sync (Cloud -> Pi):**
   - Pi queries updated pond configurations or alert acknowledgements from Supabase where `updated_at > last_sync_time`.
   - Updates local SQLite records.
4. **Conflict Resolution:**
   - **Telemetry readings:** Strictly additive and immutable. No conflicts possible.
   - **Pond configurations:** **Last-Write-Wins (LWW)** with a version increment counter (`version_num`). Higher version wins; identical versions break ties with latest UTC timestamp.
