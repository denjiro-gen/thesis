import time
import datetime
import logging
import requests
from app.database import get_db
from app.config import SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
from app.routers.sync import check_wan_connectivity

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("sync_worker")

def run_sync_cycle():
    """Runs a single synchronization cycle from local SQLite to Supabase Cloud."""
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        logger.debug("Supabase credentials not configured; skipping cloud push.")
        return 0

    if not check_wan_connectivity():
        logger.info("Farm is offline. Local telemetry remains buffered in SQLite.")
        return 0

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT id, device_id, pond_id, timestamp, do_mg_l, ph, ammonia_mg_l,
                   ammonia_type, water_temp_c, battery_voltage_v, solar_current_ma, is_simulated
            FROM readings 
            WHERE sync_status = 'PENDING' 
            ORDER BY timestamp ASC 
            LIMIT 100;
        """)
        pending_rows = cursor.fetchall()
        if not pending_rows:
            return 0

        logger.info(f"Uploading {len(pending_rows)} pending sensor records to Supabase...")

        endpoint = f"{SUPABASE_URL.rstrip('/')}/rest/v1/readings"
        headers = {
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates"
        }

        # 1. Sync Pending Ponds
        cursor.execute("""
            SELECT pond_id, user_id, device_id, name, primary_species, pond_type, 
                   water_source, surface_area_sqm, depth_meters, fish_count, production_stage
            FROM ponds 
            WHERE sync_status = 'PENDING';
        """)
        pending_ponds = cursor.fetchall()
        if pending_ponds:
            try:
                from sync_to_supabase import to_valid_uuid
                supabase_ponds = []
                for p in pending_ponds:
                    supabase_ponds.append({
                        "pond_id": to_valid_uuid(p["pond_id"]),
                        "user_id": to_valid_uuid(p["user_id"]),
                        "device_id": p.get("device_id"),
                        "name": p["name"],
                        "species": p.get("primary_species") or "Tilapia",
                        "pond_type": p.get("pond_type") or "earthen",
                        "water_source": p.get("water_source") or "groundwater",
                        "surface_area_sqm": float(p.get("surface_area_sqm") or 1000.0),
                        "depth_meters": float(p.get("depth_meters") or 1.5),
                        "fish_count": int(p.get("fish_count") or 5000),
                        "production_stage": p.get("production_stage") or "growout"
                    })
                ponds_endpoint = f"{SUPABASE_URL.rstrip('/')}/rest/v1/ponds"
                p_res = requests.post(ponds_endpoint, json=supabase_ponds, headers=headers, timeout=10)
                if p_res.status_code in (200, 201):
                    p_ids = [p["pond_id"] for p in pending_ponds]
                    placeholders_p = ",".join("?" for _ in p_ids)
                    cursor.execute(f"UPDATE ponds SET sync_status = 'SYNCED' WHERE pond_id IN ({placeholders_p});", p_ids)
                    logger.info(f"Successfully uploaded and confirmed {len(p_ids)} pending ponds to Supabase.")
            except Exception as pe:
                logger.error(f"Error syncing pending ponds to Supabase: {pe}")

        # 2. Sync Pending Readings
        try:
            res = requests.post(endpoint, json=pending_rows, headers=headers, timeout=10)
            if res.status_code in (200, 201):
                now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
                ids = [r["id"] for r in pending_rows]
                placeholders = ",".join("?" for _ in ids)
                cursor.execute(f"""
                    UPDATE readings 
                    SET sync_status = 'SYNCED', sync_timestamp = ?
                    WHERE id IN ({placeholders});
                """, [now_iso] + ids)
                logger.info(f"Successfully uploaded and confirmed {len(ids)} records.")
                return len(ids)
            else:
                logger.error(f"Supabase returned error HTTP {res.status_code}: {res.text}")
                return 0
        except Exception as e:
            logger.error(f"Failed to communicate with Supabase: {e}")
            return 0

if __name__ == "__main__":
    logger.info("PondGuard AI Background Sync Worker Started.")
    while True:
        try:
            run_sync_cycle()
        except Exception as e:
            logger.error(f"Unexpected error in sync cycle: {e}")
        time.sleep(60) # Poll every 60 seconds
