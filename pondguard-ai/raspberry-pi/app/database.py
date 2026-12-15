import sqlite3
import os
import hashlib
from contextlib import contextmanager
from typing import Generator
from app.config import DB_PATH, SCHEMA_PATH
from app.species_database import SPECIES_DATABASE

def dict_factory(cursor, row):
    d = {}
    for idx, col in enumerate(cursor.description):
        d[col[0]] = row[idx]
    return d

def get_connection() -> sqlite3.Connection:
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = dict_factory
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA synchronous = NORMAL;")
    return conn

@contextmanager
def get_db() -> Generator[sqlite3.Connection, None, None]:
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def _run_migrations(conn: sqlite3.Connection):
    """
    Idempotent schema migrations applied at startup.
    Each migration is safe to run on every restart.
    """
    cursor = conn.cursor()

    # --- Migration: Remove UNIQUE(device_id, timestamp) from readings ---
    # The old constraint causes valid new readings to be silently dropped when the
    # ESP32 NTP is unavailable and fallback timestamps (2026-01-01) are reused across
    # sessions. Deduplication is now done at application layer by reading ID.
    cursor.execute("PRAGMA table_info(readings);")
    # Check if the unique constraint still exists by inspecting the CREATE TABLE statement
    cursor.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='readings';")
    row = cursor.fetchone()
    if row and row.get("sql") and "UNIQUE(device_id, timestamp)" in row["sql"]:
        # Recreate readings table without the UNIQUE(device_id, timestamp) constraint.
        # The PRIMARY KEY on `id` still provides full deduplication by reading ID.
        conn.execute("PRAGMA foreign_keys = OFF;")
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS readings_new (
                id TEXT PRIMARY KEY,
                device_id TEXT NOT NULL,
                pond_id TEXT,
                timestamp TEXT NOT NULL,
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
                created_at TEXT DEFAULT (datetime('now', 'utc'))
            );
            INSERT OR IGNORE INTO readings_new SELECT * FROM readings;
            DROP TABLE readings;
            ALTER TABLE readings_new RENAME TO readings;
            CREATE INDEX IF NOT EXISTS idx_readings_pond_time ON readings(pond_id, timestamp DESC);
            CREATE INDEX IF NOT EXISTS idx_readings_created ON readings(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_readings_sync ON readings(sync_status);
        """)
        conn.execute("PRAGMA foreign_keys = ON;")

    # --- Migration: Create forecast_runs table if not present ---
    # Added after initial DB creation; safe to run on every restart.
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='forecast_runs';")
    if not cursor.fetchone():
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS forecast_runs (
                id TEXT PRIMARY KEY,
                pond_id TEXT NOT NULL,
                user_id TEXT,
                species TEXT NOT NULL,
                generated_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                horizon_hours INTEGER DEFAULT 24,
                overall_risk_level TEXT DEFAULT 'NORMAL',
                is_reliable INTEGER DEFAULT 1,
                unreliable_reason TEXT,
                calculation_source TEXT,
                model_version TEXT,
                payload_json TEXT NOT NULL,
                created_at TEXT DEFAULT (datetime('now', 'utc'))
            );
            CREATE INDEX IF NOT EXISTS idx_forecast_runs_pond_exp ON forecast_runs(pond_id, expires_at DESC);
        """)
        print("[MIGRATION] Created missing forecast_runs table.")

    # --- Migration: Enforce 1-to-1 Device-to-Pond Association ---
    # Clean up any legacy duplicates so each device is associated with at most ONE pond.
    # Keep the most recently updated/created pond for each device, unlink older ones.
    cursor.execute("""
        SELECT device_id, COUNT(*) as cnt
        FROM ponds
        WHERE device_id IS NOT NULL
        GROUP BY device_id
        HAVING cnt > 1;
    """)
    duplicate_devices = cursor.fetchall()
    for dup in duplicate_devices:
        dev_id = dup["device_id"]
        cursor.execute("""
            SELECT pond_id FROM ponds
            WHERE device_id = ?
            ORDER BY updated_at DESC, created_at DESC;
        """, (dev_id,))
        rows = cursor.fetchall()
        if len(rows) > 1:
            # Keep the first (most recent), clear the rest
            keep_pond_id = rows[0]["pond_id"]
            other_pond_ids = [r["pond_id"] for r in rows[1:]]
            placeholders = ",".join("?" for _ in other_pond_ids)
            cursor.execute(f"UPDATE ponds SET device_id = NULL WHERE pond_id IN ({placeholders});", other_pond_ids)
            print(f"[MIGRATION] Unlinked device {dev_id} from {len(other_pond_ids)} older pond(s); preserved link to active pond {keep_pond_id}.")

    # Create partial unique index to guarantee at DB engine level that no device is assigned to multiple ponds
    cursor.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_ponds_unique_active_device ON ponds(device_id) WHERE device_id IS NOT NULL;")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_readings_device_time ON readings(device_id, timestamp DESC);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_alerts_pond_status ON alerts(pond_id, status);")


def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    with get_connection() as conn:
        if os.path.exists(SCHEMA_PATH):
            with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
                schema_sql = f.read()
            conn.executescript(schema_sql)
            conn.commit()

        # Run idempotent schema migrations
        _run_migrations(conn)
        conn.commit()

        cursor = conn.cursor()

        # 1. Seed or populate species_catalog from verified SPECIES_DATABASE
        for sp_name, data in SPECIES_DATABASE.items():
            cursor.execute("SELECT species_id FROM species_catalog WHERE common_name = ?;", (sp_name,))
            if not cursor.fetchone():
                cursor.execute("""
                    INSERT INTO species_catalog (
                        species_id, common_name, scientific_name, category, reference_source,
                        do_crit_hypoxia, do_warning, do_optimal_min,
                        ph_crit_low, ph_suboptimal_low, ph_optimal_min, ph_optimal_max, ph_suboptimal_high, ph_crit_high,
                        nh3_warning, nh3_critical,
                        temp_min_tolerated, temp_optimal_min, temp_optimal_max, temp_max_tolerated,
                        is_system_verified
                    ) VALUES (
                        ?, ?, ?, ?, ?,
                        ?, ?, ?,
                        ?, ?, ?, ?, ?, ?,
                        ?, ?,
                        ?, ?, ?, ?,
                        1
                    );
                """, (
                    sp_name.lower().replace(" ", "_"), sp_name, data["scientific_name"], data["category"], data["reference_source"],
                    data["do_mg_l"]["critical_hypoxia"], data["do_mg_l"]["warning"], data["do_mg_l"]["optimal_min"],
                    data["ph"]["critical_low"], data["ph"]["suboptimal_low"], data["ph"]["optimal_min"], data["ph"]["optimal_max"],
                    data["ph"]["suboptimal_high"], data["ph"]["critical_high"],
                    data["unionized_nh3_mg_l"]["warning"], data["unionized_nh3_mg_l"]["critical"],
                    data["water_temp_c"]["min_tolerated"], data["water_temp_c"]["optimal_min"],
                    data["water_temp_c"]["optimal_max"], data["water_temp_c"]["max_tolerated"]
                ))

        # 2. Seed initial demo user if empty
        cursor.execute("SELECT COUNT(*) as cnt FROM users;")
        if cursor.fetchone()["cnt"] == 0:
            from app.auth import hash_password
            demo_pwd_hash = hash_password("thesis2026")
            cursor.execute("""
                INSERT INTO users (id, username, full_name, password_hash, role)
                VALUES ('usr-thesis-lead', 'farmer_juan', 'Juan Dela Cruz', ?, 'farmer');
            """, (demo_pwd_hash,))

        # 3. Seed hardware test devices if empty
        cursor.execute("SELECT COUNT(*) as cnt FROM devices;")
        if cursor.fetchone()["cnt"] == 0:
            token_str = "claim-token-2026-auth"
            token_hash = hashlib.sha256(token_str.encode("utf-8")).hexdigest()
            cursor.execute("""
                INSERT INTO devices (device_id, hardware_version, firmware_version, claim_status, claim_token_hash, status)
                VALUES ('PG-DEV-8F2A109B', 'ESP32-V1.2', '1.0.4', 'UNCLAIMED', ?, 'AWAITING_SETUP');
            """, (token_hash,))
            cursor.execute("""
                INSERT INTO devices (device_id, hardware_version, firmware_version, claim_status, claim_token_hash, status)
                VALUES ('PG-DEV-3C1B92D4', 'ESP32-V1.2', '1.0.4', 'UNCLAIMED', ?, 'AWAITING_SETUP');
            """, (token_hash,))

        # 4. Seed demo pond with species if empty
        cursor.execute("SELECT COUNT(*) as cnt FROM ponds;")
        if cursor.fetchone()["cnt"] == 0:
            cursor.execute("""
                INSERT INTO ponds (
                    pond_id, user_id, device_id, name, primary_species, species_list_json,
                    is_polyculture, pond_type, water_source, surface_area_sqm, depth_meters,
                    fish_count, production_stage, stocking_density, region
                ) VALUES (
                    'p-demo-01', 'usr-thesis-lead', 'PG-DEV-8F2A109B', 'Tilapia Grow-out Pond 1',
                    'Tilapia', '["Tilapia"]', 0, 'earthen', 'groundwater', 1000.0, 1.5,
                    5000, 'growout', 5.0, 'Laguna, Philippines'
                );
            """)

        conn.commit()
