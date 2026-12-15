from fastapi import APIRouter, HTTPException, Depends, status
import uuid
import json
import datetime
from typing import Optional
from pydantic import BaseModel
from app.database import get_db
from app.models import PondCreateRequest, PondUpdateRequest
from app.auth import get_optional_user

router = APIRouter(prefix="/api/ponds", tags=["ponds"])

def sync_pond_to_supabase_immediate(p: dict) -> bool:
    try:
        from app.config import SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
        from sync_to_supabase import to_valid_uuid, post_to_supabase, is_service_role_key
        if not SUPABASE_URL:
            return False
        has_srv = is_service_role_key(SUPABASE_SERVICE_ROLE_KEY)
        key = SUPABASE_SERVICE_ROLE_KEY if has_srv else (SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY)
        if not key:
            return False
        record = [{
            "pond_id": to_valid_uuid(p["pond_id"]),
            "user_id": to_valid_uuid(p["user_id"]),
            "device_id": p.get("device_id"),
            "name": p["name"],
            "species": p.get("primary_species") or p.get("species") or "Tilapia",
            "pond_type": p.get("pond_type") or "earthen",
            "water_source": p.get("water_source") or "groundwater",
            "surface_area_sqm": float(p.get("surface_area_sqm") or 1000.0),
            "depth_meters": float(p.get("depth_meters") or 1.5),
            "fish_count": int(p.get("fish_count") or 5000),
            "production_stage": p.get("production_stage") or "growout"
        }]
        ok, msg = post_to_supabase("ponds", record, key)
        return ok
    except Exception as e:
        print(f"[Supabase Sync] Immediate pond push error: {e}")
        return False

def fetch_ponds_from_supabase_for_user(user_id: str) -> list:
    try:
        from app.config import SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
        from sync_to_supabase import to_valid_uuid, is_service_role_key
        import urllib.request
        if not SUPABASE_URL:
            return []
        has_srv = is_service_role_key(SUPABASE_SERVICE_ROLE_KEY)
        key = SUPABASE_SERVICE_ROLE_KEY if has_srv else (SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY)
        if not key:
            return []
        target_uid = to_valid_uuid(user_id)
        url = f"{SUPABASE_URL.rstrip('/')}/rest/v1/ponds?user_id=eq.{target_uid}&select=*"
        headers = {
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Accept": "application/json"
        }
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=5.0) as res:
            if res.status == 200:
                return json.loads(res.read().decode("utf-8"))
    except Exception as e:
        print(f"[Supabase Sync] Fetch user ponds error: {e}")
    return []

@router.get("")
def list_ponds(user_id: Optional[str] = None, user: dict = Depends(get_optional_user)):
    """Lists ponds owned by the authenticated user (or all ponds in local unauthenticated test mode)."""
    target_user_id = (user["sub"] if user else None) or user_id
    with get_db() as conn:
        cursor = conn.cursor()
        if target_user_id:
            cursor.execute("SELECT * FROM ponds WHERE user_id = ? ORDER BY created_at DESC;", (target_user_id,))
            rows = cursor.fetchall()
            # If no ponds found in local SQLite, attempt to restore from Supabase
            if len(rows) == 0:
                cloud_ponds = fetch_ponds_from_supabase_for_user(target_user_id)
                now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
                for cp in cloud_ponds:
                    p_id = cp.get("pond_id") or str(uuid.uuid4())
                    cursor.execute("""
                        INSERT OR IGNORE INTO ponds (
                            pond_id, user_id, device_id, name, primary_species, species_list_json,
                            is_polyculture, pond_type, water_source, surface_area_sqm, depth_meters,
                            fish_count, production_stage, sync_status, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 'SYNCED', ?, ?);
                    """, (
                        p_id, target_user_id, cp.get("device_id"), cp.get("name") or "Aquaculture Pond",
                        cp.get("species") or "Tilapia", json.dumps([cp.get("species") or "Tilapia"]),
                        cp.get("pond_type") or "earthen", cp.get("water_source") or "groundwater",
                        cp.get("surface_area_sqm") or 1000.0, cp.get("depth_meters") or 1.5,
                        cp.get("fish_count") or 5000, cp.get("production_stage") or "growout",
                        now_iso, now_iso
                    ))
                conn.commit()
                cursor.execute("SELECT * FROM ponds WHERE user_id = ? ORDER BY created_at DESC;", (target_user_id,))
                rows = cursor.fetchall()
        else:
            cursor.execute("SELECT * FROM ponds ORDER BY created_at DESC;")
            rows = cursor.fetchall()

        for r in rows:
            if r.get("species_list_json"):
                try:
                    r["species_list"] = json.loads(r["species_list_json"])
                except Exception:
                    r["species_list"] = [r["primary_species"]]
            else:
                r["species_list"] = [r["primary_species"]]
        return {"status": "success", "count": len(rows), "data": rows}

@router.get("/{pond_id}")
def get_pond(pond_id: str, user: dict = Depends(get_optional_user)):
    """Gets details of a specific pond, enforcing ownership if user is authenticated."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM ponds WHERE pond_id = ?;", (pond_id,))
        pond = cursor.fetchone()
        if not pond:
            raise HTTPException(status_code=404, detail="Pond not found")

        # Allow deletion if:
        # 1. Pond has no owner set (pond['user_id'] is None)
        # 2. Authenticated user owns the pond (matches sub, id, or username)
        # 3. User is an admin or technician
        # 4. Pond belongs to default seed/demo ('usr-thesis-lead', 'offline-user', etc.)
        # 5. No user credentials passed (standalone local edge mode)
        if user and pond.get("user_id"):
            user_sub = user.get("sub") or user.get("id") or user.get("username")
            user_role = user.get("role", "farmer")
            is_owner = (pond["user_id"] == user_sub)
            is_admin_or_tech = user_role in ("admin", "technician")
            is_demo_seed = pond["user_id"] in ("usr-thesis-lead", "offline-user", "demo-farmer-01")
            if not (is_owner or is_admin_or_tech or is_demo_seed):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied. You do not own this pond.")

        cursor.execute("SELECT * FROM pond_configurations WHERE pond_id = ? ORDER BY version_num DESC;", (pond_id,))
        configs = cursor.fetchall()
        pond["config_history"] = configs
        if pond.get("species_list_json"):
            try:
                pond["species_list"] = json.loads(pond["species_list_json"])
            except Exception:
                pond["species_list"] = [pond["primary_species"]]
        return {"status": "success", "data": pond}

@router.post("", status_code=201)
def create_pond(req: PondCreateRequest, user: dict = Depends(get_optional_user)):
    """Registers a new pond with primary species and optional polyculture species list."""
    pond_id = req.pond_id or str(uuid.uuid4())
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    density = req.stocking_density or round(req.fish_count / max(req.surface_area_sqm, 1.0), 2)
    user_id = (user["sub"] if user else None) or req.user_id or "usr-thesis-lead"

    species_list = req.species_list if req.species_list else [req.primary_species]
    if req.primary_species not in species_list:
        species_list.insert(0, req.primary_species)
    is_poly = 1 if (len(species_list) > 1 or req.is_polyculture) else 0

    aeration_str = json.dumps(req.aeration_schedule_json) if req.aeration_schedule_json else None
    feeding_str = json.dumps(req.feeding_schedule_json) if req.feeding_schedule_json else None
    maint_str = json.dumps(req.maintenance_schedule_json) if req.maintenance_schedule_json else None
    species_json = json.dumps(species_list)

    with get_db() as conn:
        cursor = conn.cursor()

        # Ensure user_id exists in users table so foreign key constraint never fails
        cursor.execute("SELECT id FROM users WHERE id = ?;", (user_id,))
        if not cursor.fetchone():
            cursor.execute("""
                INSERT OR IGNORE INTO users (id, username, full_name, password_hash, role)
                VALUES (?, ?, ?, 'local-hash', 'farmer');
            """, (user_id, f"farmer_{user_id[:8]}", "Farm Account"))

        cursor.execute("""
            INSERT INTO ponds (
                pond_id, user_id, device_id, name, primary_species, species_list_json,
                is_polyculture, species_custom_name, pond_type, water_source, surface_area_sqm,
                depth_meters, fish_count, production_stage, stocking_density, aeration_schedule_json,
                feeding_schedule_json, maintenance_schedule_json, region, sync_status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?);
        """, (
            pond_id, user_id, req.device_id, req.name, req.primary_species, species_json,
            is_poly, req.species_custom_name, req.pond_type, req.water_source, req.surface_area_sqm,
            req.depth_meters, req.fish_count, req.production_stage, density, aeration_str,
            feeding_str, maint_str, req.region, now_iso, now_iso
        ))

        config_id = str(uuid.uuid4())
        config_snapshot = req.model_dump()
        cursor.execute("""
            INSERT INTO pond_configurations (
                config_id, pond_id, version_num, config_json, effective_from, created_by
            ) VALUES (?, ?, 1, ?, ?, ?);
        """, (config_id, pond_id, json.dumps(config_snapshot), now_iso, user_id))

        # If a device_id was attached, ensure 1-to-1 linkage by unlinking older ponds
        if req.device_id:
            cursor.execute("""
                UPDATE ponds SET device_id = NULL, updated_at = ?
                WHERE device_id = ? AND pond_id != ?;
            """, (now_iso, req.device_id, pond_id))
            cursor.execute("""
                UPDATE devices 
                SET claim_status = 'CLAIMED', claimed_by = ?, status = 'ONLINE', updated_at = ?
                WHERE device_id = ?;
            """, (user_id, now_iso, req.device_id))

        cursor.execute("SELECT * FROM ponds WHERE pond_id = ?;", (pond_id,))
        created_row = dict(cursor.fetchone() or {})
        created_row["species_list"] = species_list

        # Attempt immediate cloud synchronization to Supabase
        cloud_synced = sync_pond_to_supabase_immediate(created_row)
        if cloud_synced:
            cursor.execute("UPDATE ponds SET sync_status = 'SYNCED' WHERE pond_id = ?;", (pond_id,))
            created_row["sync_status"] = "SYNCED"

        return {
            "status": "success",
            "message": f"Pond '{req.name}' successfully registered with species [{', '.join(species_list)}].",
            "pond_id": pond_id,
            "primary_species": req.primary_species,
            "species_list": species_list,
            "is_polyculture": bool(is_poly),
            "version_num": 1,
            "sync_status": created_row["sync_status"],
            "data": created_row
        }

@router.get("/by-device/{device_id}")
def get_pond_by_device(device_id: str):
    """Returns the most recently configured pond for a given device_id, or null if unconfigured."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT * FROM ponds WHERE device_id = ? ORDER BY created_at DESC LIMIT 1;",
            (device_id,)
        )
        pond = cursor.fetchone()
        if not pond:
            return {"status": "success", "data": None, "configured": False}
        species_list = [pond["primary_species"]]
        if pond.get("species_list_json"):
            try:
                species_list = json.loads(pond["species_list_json"])
            except Exception:
                pass
        return {
            "status": "success",
            "configured": True,
            "data": {
                "pond_id": pond["pond_id"],
                "name": pond["name"],
                "primary_species": pond["primary_species"],
                "species_list": species_list,
                "is_polyculture": bool(pond["is_polyculture"]),
                "device_id": pond["device_id"],
            }
        }


class QuickConfigureRequest(BaseModel):
    device_id: str
    primary_species: str
    pond_name: Optional[str] = None

@router.post("/quick-configure", status_code=200)
def quick_configure_device_species(req: QuickConfigureRequest, user: dict = Depends(get_optional_user)):
    """
    Creates or updates the pond record for a device with the chosen species.
    Minimal inputs required — no need for surface_area, fish_count, etc.
    This is the fast path used by the monitoring UI species selector.
    """
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    pond_name = req.pond_name or f"Pond ({req.device_id})"
    owner_id = user["sub"] if user else "usr-thesis-lead"

    with get_db() as conn:
        cursor = conn.cursor()
        # Check if a pond already exists for this device
        cursor.execute(
            "SELECT pond_id FROM ponds WHERE device_id = ? ORDER BY created_at DESC LIMIT 1;",
            (req.device_id,)
        )
        existing = cursor.fetchone()

        if existing:
            # Update species on existing pond
            cursor.execute("""
                UPDATE ponds SET
                    primary_species = ?,
                    species_list_json = ?,
                    updated_at = ?
                WHERE pond_id = ?;
            """, (req.primary_species, json.dumps([req.primary_species]), now_iso, existing["pond_id"]))
            return {
                "status": "success",
                "action": "updated",
                "pond_id": existing["pond_id"],
                "primary_species": req.primary_species,
                "message": f"Pond species updated to {req.primary_species} for device {req.device_id}."
            }
        else:
            # Create minimal pond record linked to device, owned by the logged-in user
            pond_id = str(uuid.uuid4())
            cursor.execute("""
                INSERT INTO ponds (
                    pond_id, user_id, device_id, name, primary_species, species_list_json,
                    is_polyculture, pond_type, water_source, surface_area_sqm,
                    depth_meters, fish_count, production_stage, stocking_density,
                    sync_status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, 0, 'earthen', 'groundwater',
                          500.0, 1.5, 500, 'growout', 1.0, 'PENDING', ?, ?);
            """, (pond_id, owner_id, req.device_id, pond_name, req.primary_species,
                  json.dumps([req.primary_species]), now_iso, now_iso))
            return {
                "status": "success",
                "action": "created",
                "pond_id": pond_id,
                "primary_species": req.primary_species,
                "message": f"Pond created and linked to device {req.device_id} with species {req.primary_species}."
            }


@router.put("/{pond_id}")
def update_pond(pond_id: str, req: PondUpdateRequest, user: dict = Depends(get_optional_user)):
    """Allows users to edit pond parameters or change species configuration as farming setups evolve."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM ponds WHERE pond_id = ?;", (pond_id,))
        pond = cursor.fetchone()
        if not pond:
            raise HTTPException(status_code=404, detail="Pond not found")

        # Allow deletion if:
        # 1. Pond has no owner set (pond['user_id'] is None)
        # 2. Authenticated user owns the pond (matches sub, id, or username)
        # 3. User is an admin or technician
        # 4. Pond belongs to default seed/demo ('usr-thesis-lead', 'offline-user', etc.)
        # 5. No user credentials passed (standalone local edge mode)
        if user and pond.get("user_id"):
            user_sub = user.get("sub") or user.get("id") or user.get("username")
            user_role = user.get("role", "farmer")
            is_owner = (pond["user_id"] == user_sub)
            is_admin_or_tech = user_role in ("admin", "technician")
            is_demo_seed = pond["user_id"] in ("usr-thesis-lead", "offline-user", "demo-farmer-01")
            if not (is_owner or is_admin_or_tech or is_demo_seed):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied. You do not own this pond.")

        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        
        # Merge update fields
        name = req.name if req.name is not None else pond["name"]
        primary_species = req.primary_species if req.primary_species is not None else pond["primary_species"]
        
        if req.species_list is not None:
            species_list = req.species_list
            if primary_species not in species_list:
                species_list.insert(0, primary_species)
            species_json = json.dumps(species_list)
            is_poly = 1 if len(species_list) > 1 else 0
        else:
            species_json = pond["species_list_json"]
            is_poly = pond["is_polyculture"]

        pond_type = req.pond_type if req.pond_type is not None else pond["pond_type"]
        water_source = req.water_source if req.water_source is not None else pond["water_source"]
        surface_area = req.surface_area_sqm if req.surface_area_sqm is not None else pond["surface_area_sqm"]
        depth = req.depth_meters if req.depth_meters is not None else pond["depth_meters"]
        fish_count = req.fish_count if req.fish_count is not None else pond["fish_count"]
        production_stage = req.production_stage if req.production_stage is not None else pond["production_stage"]
        density = req.stocking_density if req.stocking_density is not None else round(fish_count / max(surface_area, 1.0), 2)
        device_id = req.device_id if req.device_id is not None else pond["device_id"]

        cursor.execute("""
            UPDATE ponds SET
                name = ?, primary_species = ?, species_list_json = ?, is_polyculture = ?,
                pond_type = ?, water_source = ?, surface_area_sqm = ?, depth_meters = ?,
                fish_count = ?, production_stage = ?, stocking_density = ?, device_id = ?,
                updated_at = ?
            WHERE pond_id = ?;
        """, (
            name, primary_species, species_json, is_poly,
            pond_type, water_source, surface_area, depth,
            fish_count, production_stage, density, device_id,
            now_iso, pond_id
        ))

        # If a device_id is linked to the pond, ensure 1-to-1 linkage and update claim status
        if device_id:
            cursor.execute("""
                UPDATE ponds SET device_id = NULL, updated_at = ?
                WHERE device_id = ? AND pond_id != ?;
            """, (now_iso, device_id, pond_id))
            owner_id = pond["user_id"] or (user["sub"] if user else "usr-thesis-lead")
            cursor.execute("""
                UPDATE devices 
                SET claim_status = 'CLAIMED', claimed_by = ?, status = 'ONLINE', updated_at = ?
                WHERE device_id = ?;
            """, (owner_id, now_iso, device_id))

        # Record new version in history
        cursor.execute("SELECT MAX(version_num) as max_v FROM pond_configurations WHERE pond_id = ?;", (pond_id,))
        curr_v = (cursor.fetchone()["max_v"] or 1) + 1
        new_config_id = str(uuid.uuid4())
        cursor.execute("""
            INSERT INTO pond_configurations (config_id, pond_id, version_num, config_json, effective_from, created_by)
            VALUES (?, ?, ?, ?, ?, ?);
        """, (new_config_id, pond_id, curr_v, json.dumps(req.model_dump(exclude_unset=True)), now_iso, pond["user_id"]))

        return {
            "status": "success",
            "message": f"Pond '{name}' updated successfully.",
            "pond_id": pond_id,
            "version_num": curr_v
        }

@router.delete("/{pond_id}")
def delete_pond(pond_id: str, user: dict = Depends(get_optional_user)):
    """Deletes a pond and associated configs, enforcing ownership if user is authenticated."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM ponds WHERE pond_id = ?;", (pond_id,))
        pond = cursor.fetchone()
        if not pond:
            raise HTTPException(status_code=404, detail="Pond not found")

        # Allow deletion if:
        # 1. Pond has no owner set (pond['user_id'] is None)
        # 2. Authenticated user owns the pond (matches sub, id, or username)
        # 3. User is an admin or technician
        # 4. Pond belongs to default seed/demo ('usr-thesis-lead', 'offline-user', etc.)
        # 5. No user credentials passed (standalone local edge mode)
        if user and pond.get("user_id"):
            user_sub = user.get("sub") or user.get("id") or user.get("username")
            user_role = user.get("role", "farmer")
            is_owner = (pond["user_id"] == user_sub)
            is_admin_or_tech = user_role in ("admin", "technician")
            is_demo_seed = pond["user_id"] in ("usr-thesis-lead", "offline-user", "demo-farmer-01")
            if not (is_owner or is_admin_or_tech or is_demo_seed):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied. You do not own this pond.")

        # Unlink any device
        if pond.get("device_id"):
            cursor.execute("UPDATE devices SET claim_status = 'UNCLAIMED', claimed_by = NULL, status = 'AWAITING_SETUP' WHERE device_id = ?;", (pond["device_id"],))

        cursor.execute("DELETE FROM pond_configurations WHERE pond_id = ?;", (pond_id,))
        cursor.execute("DELETE FROM forecasts WHERE pond_id = ?;", (pond_id,))
        cursor.execute("DELETE FROM forecast_runs WHERE pond_id = ?;", (pond_id,))
        cursor.execute("DELETE FROM alerts WHERE pond_id = ?;", (pond_id,))
        cursor.execute("UPDATE readings SET pond_id = NULL WHERE pond_id = ?;", (pond_id,))
        cursor.execute("DELETE FROM ponds WHERE pond_id = ?;", (pond_id,))
        
        # Also delete from Supabase if connected
        try:
            from app.config import SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
            from sync_to_supabase import to_valid_uuid, is_service_role_key
            import urllib.request
            if SUPABASE_URL:
                has_srv = is_service_role_key(SUPABASE_SERVICE_ROLE_KEY)
                key = SUPABASE_SERVICE_ROLE_KEY if has_srv else (SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY)
                if key:
                    del_url = f"{SUPABASE_URL.rstrip('/')}/rest/v1/ponds?pond_id=eq.{to_valid_uuid(pond_id)}"
                    del_req = urllib.request.Request(del_url, headers={"apikey": key, "Authorization": f"Bearer {key}"}, method="DELETE")
                    urllib.request.urlopen(del_req, timeout=5.0)
        except Exception as e:
            print(f"[Supabase Sync] Error deleting pond from cloud: {e}")

        return {"status": "success", "message": f"Pond '{pond['name']}' deleted successfully."}

