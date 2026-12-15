# PondGuard AI — REST API Contract & Specification

## 1. Overview & General Conventions

The PondGuard AI API is exposed locally by the Raspberry Pi FastAPI server on port `8000` (e.g., `http://192.168.4.1:8000` or `http://pondguard.local:8000`) and mirrored via Supabase Cloud PostgREST endpoints.

- **Base URL:** `/api/v1` (with `/api` compatibility aliases)
- **Content-Type:** `application/json`
- **Time Format:** ISO 8601 UTC (`YYYY-MM-DDTHH:MM:SSZ`)
- **Authentication:**
  - Devices (ESP32): Header `X-Device-Key: <secret_key>`
  - Mobile App / Local Web: Bearer JWT in `Authorization: Bearer <token>` or session token in local mode
- **Standard Success Envelope:**
  ```json
  {
    "status": "success",
    "data": { ... },
    "message": "Optional human-readable confirmation"
  }
  ```
- **Standard Error Envelope:**
  ```json
  {
    "status": "error",
    "error_code": "RESOURCE_NOT_FOUND",
    "message": "Pond with ID 'xxx' does not exist",
    "details": null
  }
  ```

---

## 2. API Endpoints

### 2.1 Health & System Diagnostics

#### `GET /api/health`
Returns the status of local edge components.
- **Request:** None
- **Response `200 OK`:**
  ```json
  {
    "status": "healthy",
    "system_time": "2026-10-12T13:30:00Z",
    "uptime_seconds": 84210,
    "sqlite_status": "connected",
    "ml_engine_status": "ready",
    "active_devices_count": 2,
    "cloud_sync_pending": 14,
    "wan_connected": false
  }
  ```

---

### 2.2 Telemetry & Sensor Readings

#### `POST /api/readings`
Primary ingestion endpoint for ESP32 and queued offline batches. Idempotent: duplicates based on `(device_id, timestamp)` are safely acknowledged without creating duplicate records.
- **Headers:** `X-Device-Key: <key>`
- **Request Body:**
  ```json
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "device_id": "PG-DEV-8F2A109B",
    "pond_id": "770e8400-e29b-41d4-a716-446655440001",
    "timestamp": "2026-10-12T13:25:00Z",
    "do_mg_l": 5.82,
    "ph": 7.41,
    "ammonia_mg_l": 0.12,
    "ammonia_type": "TAN",
    "water_temp_c": 28.5,
    "battery_voltage_v": 12.4,
    "solar_current_ma": 850.0,
    "is_simulated": false
  }
  ```
- **Response `201 Created` or `200 OK` (if deduplicated):**
  ```json
  {
    "status": "success",
    "message": "Reading ingested and evaluated",
    "deduplicated": false,
    "alerts_triggered": []
  }
  ```

#### `GET /api/readings`
Query historical readings with pagination and time range filters.
- **Query Params:**
  - `pond_id` (optional): UUID
  - `device_id` (optional): string
  - `start_time` (optional): ISO 8601
  - `end_time` (optional): ISO 8601
  - `limit` (default: 100, max: 1000)
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "device_id": "PG-DEV-8F2A109B",
        "pond_id": "770e8400-e29b-41d4-a716-446655440001",
        "timestamp": "2026-10-12T13:25:00Z",
        "do_mg_l": 5.82,
        "ph": 7.41,
        "ammonia_mg_l": 0.12,
        "ammonia_type": "TAN",
        "water_temp_c": 28.5,
        "battery_voltage_v": 12.4,
        "solar_current_ma": 850.0,
        "is_simulated": false,
        "sync_status": "SYNCED"
      }
    ]
  }
  ```

---

### 2.3 Device Management & QR Provisioning

#### `GET /api/devices`
List all devices registered on the local edge gateway.
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "data": [
      {
        "device_id": "PG-DEV-8F2A109B",
        "hardware_version": "ESP32-V1",
        "firmware_version": "1.0.0",
        "claim_status": "CLAIMED",
        "claimed_by": "usr-99",
        "last_seen_at": "2026-10-12T13:25:00Z",
        "battery_voltage_v": 12.4,
        "solar_current_ma": 850.0,
        "status": "ONLINE"
      }
    ]
  }
  ```

#### `GET /api/devices/{device_id}`
Retrieve detailed telemetry and sensor bindings for a specific device.

#### `POST /api/devices/claim`
Secure claim flow initiated when scanning a QR code.
- **Request Body:**
  ```json
  {
    "device_id": "PG-DEV-8F2A109B",
    "claim_token": "secret-one-time-token-string",
    "pond_id": "770e8400-e29b-41d4-a716-446655440001",
    "device_name": "East Tilapia Pond Monitor"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Device successfully claimed and bound to pond",
    "device_id": "PG-DEV-8F2A109B"
  }
  ```
- **Error `400 Bad Request`:** Claim token mismatch or device already claimed.

#### `GET /api/devices/{device_id}/qr`
Administrative endpoint to generate printable QR code payload and SVG/PNG.
- **Response `200 OK`:**
  ```json
  {
    "device_id": "PG-DEV-8F2A109B",
    "qr_payload": "{\"v\":1,\"id\":\"PG-DEV-8F2A109B\",\"token\":\"3a4b5c6d\"}",
    "print_label_url": "/api/devices/PG-DEV-8F2A109B/qr/image.png"
  }
  ```

---

### 2.4 Pond Registration & Configuration Wizard

#### `GET /api/ponds`
List all registered ponds for the current user.

#### `POST /api/ponds`
Create or update a fishpond profile via the wizard.
- **Request Body:**
  ```json
  {
    "name": "Nursery Pond A",
    "species": "Tilapia",
    "species_custom_name": null,
    "pond_type": "earthen",
    "water_source": "groundwater",
    "surface_area_sqm": 500.0,
    "depth_meters": 1.5,
    "fish_count": 2500,
    "production_stage": "growout",
    "stocking_density": 5.0,
    "aeration_schedule_json": [
      {"start": "22:00", "end": "06:00", "hp": 2.0}
    ],
    "feeding_schedule_json": [
      {"time": "08:00", "amount_kg": 10},
      {"time": "16:00", "amount_kg": 10}
    ],
    "maintenance_schedule_json": {
      "water_exchange_interval_days": 14,
      "exchange_pct": 20
    },
    "region": "Region IV-A, Philippines"
  }
  ```
- **Response `201 Created`:**
  ```json
  {
    "status": "success",
    "pond_id": "770e8400-e29b-41d4-a716-446655440001",
    "version_num": 1
  }
  ```

---

### 2.5 Machine Learning & Predictive Forecasts

#### `GET /api/forecasts`
Retrieve generated predictions for a pond.
- **Query Params:**
  - `pond_id`: UUID (required)
  - `horizon_hours`: `24` or `48` (default: 24)
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "pond_id": "770e8400-e29b-41d4-a716-446655440001",
    "model_name": "RandomForest_Lagged_v1",
    "model_version": "1.0.0",
    "horizon_hours": 24,
    "is_provisional": false,
    "validation_metrics": {
      "do_mae": 0.38,
      "do_rmse": 0.52,
      "ph_mae": 0.12,
      "ammonia_mae": 0.04
    },
    "predictions": [
      {
        "forecast_timestamp": "2026-10-13T04:00:00Z",
        "hours_ahead": 14,
        "predicted_do": 2.85,
        "predicted_ph": 7.15,
        "predicted_ammonia": 0.18,
        "confidence_interval": {
          "do_p10": 2.45,
          "do_p90": 3.25
        },
        "projected_risk": "WARNING"
      }
    ]
  }
  ```

---

### 2.6 Risk Assessment & Alerts

#### `GET /api/alerts`
List active or historical alerts.
- **Query Params:** `pond_id`, `status` (`ACTIVE`, `ACKNOWLEDGED`, `ALL`)

#### `POST /api/alerts/{alert_id}/acknowledge`
Acknowledge an active alert.
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "alert_id": "alert-123",
    "status": "ACKNOWLEDGED",
    "acknowledged_at": "2026-10-12T13:35:00Z"
  }
  ```

---

### 2.7 Cloud Synchronization

#### `GET /api/sync/status`
Returns synchronization stats, uncommitted local rows, and internet reachability.

#### `POST /api/sync`
Manually or periodically trigger sync between local SQLite and remote Supabase PostgreSQL.
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "records_uploaded": 45,
    "records_downloaded": 1,
    "conflicts_resolved": 0,
    "timestamp": "2026-10-12T13:36:00Z"
  }
  ```
