import datetime
import os
import subprocess
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

# Auto-load .env file if present
env_file = BASE_DIR / ".env"
if env_file.exists():
    try:
        with open(env_file, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    key, val = line.split("=", 1)
                    key = key.strip()
                    val = val.strip().strip('"').strip("'")
                    if key and key not in os.environ:
                        os.environ[key] = val
    except Exception:
        pass

_raw_db_path = os.environ.get("PONDGUARD_DB_PATH", "database/pondguard.db")
if not os.path.isabs(_raw_db_path):
    DB_PATH = str((BASE_DIR / _raw_db_path).resolve())
else:
    DB_PATH = _raw_db_path
SCHEMA_PATH = str((BASE_DIR / "database" / "schema.sql").resolve())

DEVICE_API_KEY = os.environ.get("PONDGUARD_DEVICE_KEY", "pg-secret-esp32-edge-key-2026")
SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_ANON_KEY = os.environ.get("SUPABASE_ANON_KEY", "")
SUPABASE_SERVICE_ROLE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "") or os.environ.get("SUPABASE_ANON_KEY", "")
WAN_CHECK_HOST = "1.1.1.1"
DEFAULT_SAMPLING_INTERVAL = 300

# Runtime clock offset (seconds) synced from farmer's mobile phone when Pi lacks internet/RTC
_CLOCK_OFFSET_SECONDS: float = 0.0
_BOOT_MAX_ROWID: int = 0

def set_boot_max_rowid(max_rowid: int) -> None:
    global _BOOT_MAX_ROWID
    _BOOT_MAX_ROWID = int(max_rowid or 0)

def get_utc_now() -> datetime.datetime:
    """Returns current UTC time adjusted by mobile-synced clock offset when Pi is offline."""
    return datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(seconds=_CLOCK_OFFSET_SECONDS)

def sync_clock_from_iso(client_utc_iso: str) -> dict:
    """Adjusts Pi OS clock (if permitted), stores offset, and fixes any readings logged during this boot."""
    global _CLOCK_OFFSET_SECONDS
    clean = client_utc_iso.strip().replace("Z", "+00:00")
    client_dt = datetime.datetime.fromisoformat(clean)
    if client_dt.tzinfo is None:
        client_dt = client_dt.replace(tzinfo=datetime.timezone.utc)
    else:
        client_dt = client_dt.astimezone(datetime.timezone.utc)

    os_now = datetime.datetime.now(datetime.timezone.utc)
    diff_sec = (client_dt - os_now).total_seconds()

    # Best-effort OS clock update if passwordless sudo is available
    os_updated = False
    if abs(diff_sec) > 60:
        try:
            iso_str = client_dt.strftime("%Y-%m-%d %H:%M:%S")
            res = subprocess.run(
                ["sudo", "-n", "date", "-u", "-s", iso_str],
                capture_output=True,
                timeout=3,
            )
            os_updated = (res.returncode == 0)
        except Exception:
            os_updated = False

    if os_updated:
        _CLOCK_OFFSET_SECONDS = 0.0
    else:
        _CLOCK_OFFSET_SECONDS = diff_sec

    # Retroactively align readings inserted since this Pi boot before the phone connected
    fixed_rows = 0
    if abs(diff_sec) > 60:
        try:
            import sqlite3
            conn = sqlite3.connect(DB_PATH, timeout=5.0)
            cur = conn.cursor()
            cur.execute("SELECT rowid, created_at FROM readings WHERE rowid > ?;", (_BOOT_MAX_ROWID,))
            for rid, created_at in cur.fetchall():
                if not created_at:
                    continue
                try:
                    c_dt = datetime.datetime.strptime(created_at[:19], "%Y-%m-%d %H:%M:%S").replace(tzinfo=datetime.timezone.utc)
                    # Only adjust timestamps that appear to be from the un-synced OS clock
                    if (client_dt - c_dt).total_seconds() > 60:
                        new_created = (c_dt + datetime.timedelta(seconds=diff_sec)).strftime("%Y-%m-%d %H:%M:%S")
                        cur.execute("UPDATE readings SET created_at = ? WHERE rowid = ?;", (new_created, rid))
                        fixed_rows += 1
                except Exception:
                    pass
            conn.commit()
            conn.close()
        except Exception:
            pass

    return {
        "os_clock_updated": os_updated,
        "offset_seconds": round(_CLOCK_OFFSET_SECONDS, 1),
        "retroactively_fixed_rows": fixed_rows,
        "effective_utc": get_utc_now().isoformat(),
    }
