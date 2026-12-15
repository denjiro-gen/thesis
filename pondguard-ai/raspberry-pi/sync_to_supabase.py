"""
PondGuard AI — Supabase Cloud Data Synchronizer
Pushes local SQLite data (users, ponds, devices, readings) to Supabase cloud.
"""

import os
import json
import uuid
import sqlite3
import urllib.request
import urllib.error
from app.config import DB_PATH, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY

def to_valid_uuid(val: str) -> str:
    """Ensure string is a valid UUID, or convert deterministically."""
    if not val:
        return None
    try:
        return str(uuid.UUID(str(val)))
    except (ValueError, AttributeError):
        # Generate deterministic UUID from namespace
        return str(uuid.uuid5(uuid.NAMESPACE_DNS, f"pondguard.{val}"))

def is_service_role_key(token: str) -> bool:
    try:
        parts = token.split(".")
        if len(parts) >= 2:
            import base64
            padded = parts[1] + "=="
            payload = json.loads(base64.urlsafe_b64decode(padded.encode()).decode())
            return payload.get("role") == "service_role"
    except Exception:
        pass
    return False

def post_to_supabase(endpoint: str, records: list, key: str) -> tuple[bool, str]:
    if not SUPABASE_URL:
        return False, "SUPABASE_URL is not configured in .env"
    
    url = f"{SUPABASE_URL.rstrip('/')}/rest/v1/{endpoint}"
    data_json = json.dumps(records).encode("utf-8")
    
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates"
    }
    
    req = urllib.request.Request(url, data=data_json, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=12.0) as res:
            return True, f"Success HTTP {res.status}"
    except urllib.error.HTTPError as e:
        err_msg = e.read().decode("utf-8", errors="replace")
        return False, f"HTTP {e.code}: {err_msg}"
    except Exception as e:
        return False, str(e)

def get_or_create_auth_user(u: dict, key: str, existing_auth: list) -> str:
    """Ensure user exists in Supabase Auth (auth.users) and return their auth UUID."""
    username = u["username"].lower().strip()
    email_farm = f"{username}@pondguard.farm"
    email_local = f"{username}@pondguard.local"
    
    # Check if already in auth.users by email or username metadata
    for auth_u in existing_auth:
        u_email = auth_u.get("email", "").lower()
        meta = auth_u.get("user_metadata") or {}
        if u_email in (email_farm, email_local) or meta.get("username") == username:
            return auth_u["id"]

    # Not found, create via Supabase Admin Auth API
    url = f"{SUPABASE_URL.rstrip('/')}/auth/v1/admin/users"
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json"
    }
    payload = {
        "email": email_farm,
        "password": "Password2026!",
        "email_confirm": True,
        "user_metadata": {
            "full_name": u["full_name"] or u["username"],
            "role": u.get("role") or "farmer",
            "username": username
        }
    }
    req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=12.0) as res:
            data = json.loads(res.read().decode("utf-8"))
            return data["id"]
    except Exception as e:
        print(f"   [!] Note creating auth user for {username}: {e}")
        return None

def fetch_existing_auth_users(key: str) -> list:
    url = f"{SUPABASE_URL.rstrip('/')}/auth/v1/admin/users"
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}"
    }
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=12.0) as res:
            data = json.loads(res.read().decode("utf-8"))
            return data.get("users", [])
    except Exception:
        return []

def sync():
    print("=" * 60)
    print(" PondGuard AI - Cloud Data Synchronizer")
    print("=" * 60)
    print(f"Connecting to local SQLite: {DB_PATH}")
    if not os.path.exists(DB_PATH):
        print("ERROR: SQLite database file does not exist.")
        return

    # Check key role
    has_srv_key = is_service_role_key(SUPABASE_SERVICE_ROLE_KEY)
    active_key = SUPABASE_SERVICE_ROLE_KEY if has_srv_key else (SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY)
    
    print(f"Target Supabase Project : {SUPABASE_URL}")
    print(f"Key Type In Use         : {'SERVICE_ROLE (RLS Bypass Active)' if has_srv_key else 'ANON (Subject to Row-Level Security)'}")

    if not has_srv_key:
        print("\n[!] NOTICE ON RLS:")
        print("    Your .env file has the 'anon' public key in SUPABASE_SERVICE_ROLE_KEY.")
        print("    Because Supabase tables have Row-Level Security (RLS) enabled, anonymous")
        print("    inserts on 'devices' or 'profiles' will return HTTP 401 / 42501.")
        print("    To fix this permanently, copy your 'service_role' secret from:")
        print("    Supabase Dashboard -> Project Settings -> API -> service_role secret")
        print("    and paste it into raspberry-pi/.env as SUPABASE_SERVICE_ROLE_KEY=...\n")

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    user_map = {}   # local_id / username -> supabase_auth_uuid
    pond_map = {}   # local_pond_id -> supabase_pond_uuid

    # 1. Sync Profiles (from local users & Supabase Auth)
    cursor.execute("SELECT id, username, full_name, role FROM users;")
    users = [dict(r) for r in cursor.fetchall()]
    if users:
        print(f"1. Syncing {len(users)} user profiles...")
        existing_auth = fetch_existing_auth_users(active_key)
        supabase_profiles = []

        for u in users:
            auth_uid = get_or_create_auth_user(u, active_key, existing_auth)
            if not auth_uid:
                auth_uid = to_valid_uuid(u["id"])
            user_map[u["id"]] = auth_uid
            user_map[u["username"]] = auth_uid

            email = f"{u['username'].lower().strip()}@pondguard.farm"
            supabase_profiles.append({
                "id": auth_uid,
                "email": email,
                "full_name": u["full_name"] or u["username"],
                "role": u.get("role") or "farmer"
            })

        ok, msg = post_to_supabase("profiles", supabase_profiles, active_key)
        print(f"   -> Profiles upload: {'[SUCCESS]' if ok else '[FAILED]'} {msg}")

    # Fallback default user for orphaned records
    default_uid = list(user_map.values())[0] if user_map else str(uuid.uuid4())

    # 2. Sync Devices
    cursor.execute("SELECT device_id, hardware_version, firmware_version, claim_status, status FROM devices;")
    devices = [dict(r) for r in cursor.fetchall()]
    if devices:
        print(f"\n2. Syncing {len(devices)} devices...")
        supabase_devices = []
        for d in devices:
            supabase_devices.append({
                "device_id": d["device_id"],
                "hardware_version": d["hardware_version"] or "ESP32-V1.2",
                "firmware_version": d["firmware_version"] or "1.0.4",
                "claim_status": d["claim_status"] or "UNCLAIMED",
                "status": d["status"] or "ONLINE"
            })
        ok, msg = post_to_supabase("devices", supabase_devices, active_key)
        print(f"   -> Devices upload: {'[SUCCESS]' if ok else '[FAILED]'} {msg}")

    # 3. Sync Ponds
    cursor.execute("""
        SELECT pond_id, user_id, device_id, name, primary_species, pond_type, 
               water_source, surface_area_sqm, depth_meters, fish_count, 
               production_stage, created_at, updated_at
        FROM ponds;
    """)
    ponds = [dict(r) for r in cursor.fetchall()]
    if ponds:
        print(f"\n3. Syncing {len(ponds)} ponds...")
        supabase_ponds = []
        for p in ponds:
            target_user_uid = user_map.get(p["user_id"]) or default_uid
            target_pond_uid = to_valid_uuid(p["pond_id"])
            pond_map[p["pond_id"]] = target_pond_uid

            supabase_ponds.append({
                "pond_id": target_pond_uid,
                "user_id": target_user_uid,
                "device_id": p.get("device_id"),
                "name": p["name"],
                "species": p["primary_species"] or "Tilapia",
                "pond_type": p["pond_type"] or "earthen",
                "water_source": p["water_source"] or "groundwater",
                "surface_area_sqm": float(p["surface_area_sqm"] or 1000.0),
                "depth_meters": float(p["depth_meters"] or 1.5),
                "fish_count": int(p["fish_count"] or 5000),
                "production_stage": p["production_stage"] or "growout"
            })
        ok, msg = post_to_supabase("ponds", supabase_ponds, active_key)
        print(f"   -> Ponds upload: {'[SUCCESS]' if ok else '[FAILED]'} {msg}")

    # 4. Sync Readings
    cursor.execute("SELECT * FROM readings LIMIT 200;")
    readings = [dict(r) for r in cursor.fetchall()]
    if readings:
        print(f"\n4. Syncing {len(readings)} telemetry readings...")
        supabase_readings = []
        for r in readings:
            p_id = pond_map.get(r.get("pond_id")) if r.get("pond_id") else None
            supabase_readings.append({
                "id": to_valid_uuid(r["id"]),
                "device_id": r["device_id"],
                "pond_id": p_id,
                "timestamp": r["timestamp"],
                "do_mg_l": r["do_mg_l"],
                "ph": r["ph"],
                "ammonia_mg_l": r["ammonia_mg_l"],
                "ammonia_type": r.get("ammonia_type") or "TAN",
                "water_temp_c": r.get("water_temp_c"),
                "battery_voltage_v": r.get("battery_voltage_v"),
                "solar_current_ma": r.get("solar_current_ma"),
                "is_simulated": bool(r.get("is_simulated", 0))
            })
        ok, msg = post_to_supabase("readings", supabase_readings, active_key)
        print(f"   -> Readings upload: {'[SUCCESS]' if ok else '[FAILED]'} {msg}")

    print("\n" + "=" * 60)
    print(" Sync Process Finished")
    print("=" * 60)

    return {
        "status": "success",
        "profiles_synced": len(supabase_profiles) if 'supabase_profiles' in locals() else 0,
        "devices_synced": len(supabase_devices) if 'supabase_devices' in locals() else 0,
        "ponds_synced": len(supabase_ponds) if 'supabase_ponds' in locals() else 0,
        "readings_synced": len(supabase_readings) if 'supabase_readings' in locals() else 0,
    }

if __name__ == "__main__":
    sync()
