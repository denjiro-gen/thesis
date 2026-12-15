-- ============================================================================
-- PondGuard AI — Local Raspberry Pi SQLite Database Schema
-- Version: 2.0.0 (Species-Based AI & User Authentication Support)
-- ============================================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;

-- ----------------------------------------------------------------------------
-- Table: users (Authenticated user accounts with hashed credentials)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,                       -- UUID string
    username TEXT UNIQUE NOT NULL,             -- Unique login handle
    full_name TEXT NOT NULL,                   -- User's display name
    password_hash TEXT NOT NULL,               -- bcrypt hashed password
    role TEXT DEFAULT 'farmer',                -- farmer, technician, researcher, admin
    created_at TEXT DEFAULT (datetime('now', 'utc')),
    updated_at TEXT DEFAULT (datetime('now', 'utc'))
);

CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- ----------------------------------------------------------------------------
-- Table: species_catalog (Extensible Aquatic Species Reference Profiles)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS species_catalog (
    species_id TEXT PRIMARY KEY,               -- e.g. "tilapia", "catfish", "crayfish", or uuid
    common_name TEXT UNIQUE NOT NULL,          -- "Tilapia", "Catfish", "Crayfish", "Milkfish", "Freshwater Shrimp"
    scientific_name TEXT,
    category TEXT NOT NULL,                    -- finfish, crustacean, polyculture, custom
    reference_source TEXT,                     -- FAO / Technical Research Citation
    do_crit_hypoxia REAL NOT NULL,             -- Dissolved oxygen critical alert (< mg/L)
    do_warning REAL NOT NULL,                  -- DO warning threshold (< mg/L)
    do_optimal_min REAL NOT NULL,              -- DO optimal lower bound (mg/L)
    ph_crit_low REAL NOT NULL,                 -- Lethal acidic threshold (< pH)
    ph_suboptimal_low REAL NOT NULL,           -- Sub-optimal low
    ph_optimal_min REAL NOT NULL,              -- Optimal pH lower bound
    ph_optimal_max REAL NOT NULL,              -- Optimal pH upper bound
    ph_suboptimal_high REAL NOT NULL,          -- Sub-optimal high
    ph_crit_high REAL NOT NULL,                -- Lethal alkaline threshold (> pH)
    nh3_warning REAL NOT NULL,                 -- Un-ionized ammonia warning (mg/L NH3-N)
    nh3_critical REAL NOT NULL,                -- Un-ionized ammonia critical (mg/L NH3-N)
    temp_min_tolerated REAL NOT NULL,
    temp_optimal_min REAL NOT NULL,
    temp_optimal_max REAL NOT NULL,
    temp_max_tolerated REAL NOT NULL,
    is_system_verified INTEGER DEFAULT 1,      -- 1 for vetted FAO literature, 0 for user custom additions
    created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT DEFAULT (datetime('now', 'utc'))
);

-- ----------------------------------------------------------------------------
-- Table: devices (Hardware nodes registered or paired)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS devices (
    device_id TEXT PRIMARY KEY,                -- e.g. "PG-DEV-8F2A109B"
    hardware_version TEXT DEFAULT 'ESP32-V1',
    firmware_version TEXT DEFAULT '1.0.0',
    claim_status TEXT DEFAULT 'UNCLAIMED',      -- UNCLAIMED, CLAIMED, REVOKED
    claim_token_hash TEXT,                     -- SHA-256 of the one-time provisioning token
    claimed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    claimed_at TEXT,
    last_seen_at TEXT,
    ip_address TEXT,
    mac_address TEXT,
    battery_voltage_v REAL,
    solar_current_ma REAL,
    status TEXT DEFAULT 'AWAITING_SETUP',      -- ONLINE, OFFLINE, AWAITING_SETUP, ATTENTION
    api_key_hash TEXT,                         -- Key used by ESP32 to authorize REST ingestion
    created_at TEXT DEFAULT (datetime('now', 'utc')),
    updated_at TEXT DEFAULT (datetime('now', 'utc'))
);

CREATE INDEX IF NOT EXISTS idx_devices_claim_status ON devices(claim_status);
CREATE INDEX IF NOT EXISTS idx_devices_last_seen ON devices(last_seen_at);

-- ----------------------------------------------------------------------------
-- Table: ponds (Aquaculture ponds profiles with species configuration)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ponds (
    pond_id TEXT PRIMARY KEY,                  -- UUID string
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    device_id TEXT REFERENCES devices(device_id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    primary_species TEXT NOT NULL,             -- Primary target species (e.g. Tilapia)
    species_list_json TEXT DEFAULT '[]',       -- JSON array of all co-cultured species: ["Tilapia", "Crayfish"]
    is_polyculture INTEGER DEFAULT 0,          -- 1 if multi-species pond
    species_custom_name TEXT,
    pond_type TEXT NOT NULL,                   -- earthen, concrete, lined, tank, other
    water_source TEXT NOT NULL,                -- groundwater, river, rain, municipal
    surface_area_sqm REAL NOT NULL,
    depth_meters REAL NOT NULL,
    fish_count INTEGER NOT NULL,
    production_stage TEXT NOT NULL,            -- fingerling, juvenile, growout, broodstock
    stocking_density REAL,                     -- fish/sqm or head/sqm
    aeration_schedule_json TEXT,               -- JSON: e.g. [{"start": "22:00", "end": "06:00", "hp": 2}]
    feeding_schedule_json TEXT,                -- JSON: e.g. [{"time": "08:00", "amount_kg": 15}]
    maintenance_schedule_json TEXT,            -- JSON: water exchange frequency, lime addition
    region TEXT,
    sync_status TEXT DEFAULT 'PENDING',        -- PENDING, SYNCED, CONFLICT
    created_at TEXT DEFAULT (datetime('now', 'utc')),
    updated_at TEXT DEFAULT (datetime('now', 'utc'))
);

CREATE INDEX IF NOT EXISTS idx_ponds_user_id ON ponds(user_id);
CREATE INDEX IF NOT EXISTS idx_ponds_device_id ON ponds(device_id);

-- ----------------------------------------------------------------------------
-- Table: pond_configurations (Versioned configuration history for ML tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pond_configurations (
    config_id TEXT PRIMARY KEY,                -- UUID string
    pond_id TEXT NOT NULL REFERENCES ponds(pond_id) ON DELETE CASCADE,
    version_num INTEGER NOT NULL,
    config_json TEXT NOT NULL,                 -- Complete frozen snapshot of pond params
    effective_from TEXT DEFAULT (datetime('now', 'utc')),
    effective_to TEXT,
    created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE(pond_id, version_num)
);

CREATE INDEX IF NOT EXISTS idx_pond_config_pond_id ON pond_configurations(pond_id);

-- ----------------------------------------------------------------------------
-- Table: sensors (Sensor hardware metadata and calibration records)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sensors (
    sensor_id TEXT PRIMARY KEY,
    device_id TEXT NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    pond_id TEXT REFERENCES ponds(pond_id) ON DELETE SET NULL,
    parameter_type TEXT NOT NULL,              -- DO, PH, AMMONIA, TEMP, BATTERY, SOLAR
    model TEXT NOT NULL,
    unit TEXT NOT NULL,                        -- mg/L, pH, ppm, degC, V, mA
    sampling_interval_seconds INTEGER DEFAULT 300,
    calibration_data_json TEXT,
    valid_min REAL NOT NULL,
    valid_max REAL NOT NULL,
    compensation_formula TEXT,
    status TEXT DEFAULT 'HEALTHY',             -- HEALTHY, UNCALIBRATED, FAULT, DISCONNECTED
    last_calibrated_at TEXT,
    created_at TEXT DEFAULT (datetime('now', 'utc'))
);

-- ----------------------------------------------------------------------------
-- Table: readings (Sensor telemetry time-series)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS readings (
    id TEXT PRIMARY KEY,
    device_id TEXT NOT NULL REFERENCES devices(device_id),
    pond_id TEXT REFERENCES ponds(pond_id),
    timestamp TEXT NOT NULL,                   -- ISO-8601 UTC
    do_mg_l REAL,
    ph REAL,
    ammonia_mg_l REAL,
    ammonia_type TEXT DEFAULT 'TAN',
    water_temp_c REAL,
    battery_voltage_v REAL,
    solar_current_ma REAL,
    is_simulated INTEGER DEFAULT 0,
    sync_status TEXT DEFAULT 'PENDING',
    sync_timestamp TEXT,
    created_at TEXT DEFAULT (datetime('now', 'utc')),
    UNIQUE(device_id, timestamp)
);

CREATE INDEX IF NOT EXISTS idx_readings_pond_time ON readings(pond_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_readings_sync ON readings(sync_status);

-- ----------------------------------------------------------------------------
-- Table: forecasts (ML and calibrated baseline predictions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS forecasts (
    id TEXT PRIMARY KEY,
    pond_id TEXT NOT NULL REFERENCES ponds(pond_id) ON DELETE CASCADE,
    species TEXT NOT NULL,                     -- Species context used for this prediction
    generated_at TEXT NOT NULL,                -- ISO-8601 UTC
    target_timestamp TEXT NOT NULL,            -- ISO-8601 UTC
    horizon_hours INTEGER NOT NULL,            -- 24 or 48
    predicted_do REAL,
    predicted_ph REAL,
    predicted_ammonia REAL,
    confidence_interval_json TEXT,             -- JSON: p10, p90 bounds
    risk_level TEXT,                           -- NORMAL, WARNING, CRITICAL
    risk_explanation TEXT,                     -- Biological reason (e.g. nocturnal hypoxia for species)
    is_species_verified INTEGER DEFAULT 1,     -- 1 if based on vetted species data, 0 if preliminary
    model_version TEXT NOT NULL,
    sync_status TEXT DEFAULT 'PENDING',
    created_at TEXT DEFAULT (datetime('now', 'utc'))
);

CREATE INDEX IF NOT EXISTS idx_forecasts_pond_time ON forecasts(pond_id, generated_at DESC);

-- ----------------------------------------------------------------------------
-- Table: forecast_runs (Persistent 24-hour pond forecasts cached per pond)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS forecast_runs (
    id TEXT PRIMARY KEY,                       -- UUID
    pond_id TEXT NOT NULL REFERENCES ponds(pond_id) ON DELETE CASCADE,
    user_id TEXT,
    species TEXT NOT NULL,
    generated_at TEXT NOT NULL,                -- ISO-8601 UTC
    expires_at TEXT NOT NULL,                  -- ISO-8601 UTC (generated_at + 24 hours)
    horizon_hours INTEGER DEFAULT 24,
    overall_risk_level TEXT DEFAULT 'NORMAL',  -- NORMAL, WARNING, CRITICAL
    is_reliable INTEGER DEFAULT 1,             -- 1 if historical readings >= 4, 0 if insufficient
    unreliable_reason TEXT,
    calculation_source TEXT,
    model_version TEXT,
    payload_json TEXT NOT NULL,                -- Cached JSON response payload
    created_at TEXT DEFAULT (datetime('now', 'utc'))
);

CREATE INDEX IF NOT EXISTS idx_forecast_runs_pond_exp ON forecast_runs(pond_id, expires_at DESC);

-- ----------------------------------------------------------------------------
-- Table: alerts (Water-quality hazard alerts with species-specific rationale)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS alerts (
    id TEXT PRIMARY KEY,
    pond_id TEXT NOT NULL REFERENCES ponds(pond_id) ON DELETE CASCADE,
    device_id TEXT REFERENCES devices(device_id),
    species TEXT NOT NULL,                     -- Biological reference used
    reading_id TEXT REFERENCES readings(id),
    alert_type TEXT NOT NULL,                  -- LOW_DO, HIGH_PH, LOW_PH, HIGH_AMMONIA, HIGH_TEMP, LOW_TEMP, SENSOR_FAULT
    severity TEXT NOT NULL,                    -- WARNING, CRITICAL
    trigger_value REAL,
    threshold_value REAL,
    scientific_rationale TEXT,                 -- Why this condition is hazardous to this species
    recommended_action TEXT,                   -- Actionable management recommendation
    status TEXT DEFAULT 'ACTIVE',              -- ACTIVE, ACKNOWLEDGED, RESOLVED
    acknowledged_at TEXT,
    acknowledged_by TEXT REFERENCES users(id),
    resolved_at TEXT,
    created_at TEXT DEFAULT (datetime('now', 'utc')),
    updated_at TEXT DEFAULT (datetime('now', 'utc'))
);

CREATE INDEX IF NOT EXISTS idx_alerts_pond_status ON alerts(pond_id, status);

-- ----------------------------------------------------------------------------
-- Table: device_telemetry_queue (ESP32 store-and-forward staging queue)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS device_telemetry_queue (
    queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    retry_count INTEGER DEFAULT 0,
    status TEXT DEFAULT 'QUEUED',
    created_at TEXT DEFAULT (datetime('now', 'utc'))
);

-- ----------------------------------------------------------------------------
-- Table: sync_journal (Edge-Cloud synchronization audit trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sync_journal (
    journal_id TEXT PRIMARY KEY,
    entity_table TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    operation TEXT NOT NULL,                   -- INSERT, UPDATE, DELETE
    sync_status TEXT DEFAULT 'PENDING',
    retry_attempts INTEGER DEFAULT 0,
    error_message TEXT,
    occurred_at TEXT DEFAULT (datetime('now', 'utc')),
    synced_at TEXT
);
