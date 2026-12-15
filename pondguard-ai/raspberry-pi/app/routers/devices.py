from fastapi import APIRouter, HTTPException, Depends
import hashlib
import json
import datetime
from typing import Optional
from app.database import get_db
from app.models import DeviceClaimRequest
from app.auth import get_optional_user, get_current_user

router = APIRouter(prefix="/api/devices", tags=["devices"])

@router.get("")
def list_devices(user: Optional[dict] = Depends(get_optional_user)):
    claimer_id = user["sub"] if user else None
    with get_db() as conn:
        cursor = conn.cursor()
        # Build user-scoped query:
        # - Devices claimed by this user
        # - Devices assigned to this user's ponds
        # - Genuinely UNCLAIMED devices (never claimed by anyone)
        if claimer_id:
            cursor.execute("""
                SELECT d.*,
                       p.pond_id, p.name as pond_name, p.primary_species,
                       (SELECT COUNT(*) FROM readings r WHERE r.device_id = d.device_id AND r.is_simulated = 0) as real_reading_count,
                       (SELECT MAX(timestamp) FROM readings r WHERE r.device_id = d.device_id) as latest_reading_time
                FROM devices d
                LEFT JOIN ponds p ON d.device_id = p.device_id
                WHERE d.claimed_by = ?
                   OR (p.user_id = ? AND p.device_id IS NOT NULL)
                   OR (d.claim_status = 'UNCLAIMED' AND d.claimed_by IS NULL)
                GROUP BY d.device_id
                ORDER BY d.created_at DESC;
            """, (claimer_id, claimer_id))
        else:
            # No auth token: only show UNCLAIMED devices
            cursor.execute("""
                SELECT d.*,
                       NULL as pond_id, NULL as pond_name, NULL as primary_species,
                       0 as real_reading_count, NULL as latest_reading_time
                FROM devices d
                WHERE d.claim_status = 'UNCLAIMED' AND d.claimed_by IS NULL
                GROUP BY d.device_id
                ORDER BY d.created_at DESC;
            """)
        rows = cursor.fetchall()
        # Verify true online status: device is only ONLINE if it sent a reading in the last 5 minutes
        now_iso = datetime.datetime.now(datetime.timezone.utc)
        enriched = []
        for row in rows:
            d = dict(row)
            last_seen = d.get("latest_reading_time") or d.get("last_seen_at")
            if last_seen:
                try:
                    ls = datetime.datetime.fromisoformat(last_seen.replace("Z", "+00:00"))
                    if ls.tzinfo is None:
                        import datetime as dt2
                        ls = ls.replace(tzinfo=dt2.timezone.utc)
                    minutes_ago = (now_iso - ls).total_seconds() / 60
                    d["status"] = "ONLINE" if minutes_ago <= 5 else "OFFLINE"
                except Exception:
                    d["status"] = "OFFLINE"
            else:
                d["status"] = "OFFLINE"
            enriched.append(d)
        return {"status": "success", "count": len(enriched), "data": enriched}


@router.get("/{device_id}")
def get_device(device_id: str):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM devices WHERE device_id = ?;", (device_id,))
        device = cursor.fetchone()
        if not device:
            raise HTTPException(status_code=404, detail="Device not found")

        cursor.execute("SELECT * FROM sensors WHERE device_id = ?;", (device_id,))
        sensors = cursor.fetchall()
        device["sensors"] = sensors
        return {"status": "success", "data": device}

@router.post("/claim")
def claim_device(claim_req: DeviceClaimRequest, user: Optional[dict] = Depends(get_optional_user)):
    raw_token = (claim_req.claim_token or "").strip()
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    # Must have an authenticated user — no fallback to demo account
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to claim a device.")
    claimer_id = user["sub"]

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM devices WHERE device_id = ?;", (claim_req.device_id,))
        device = cursor.fetchone()

        if not device:
            raise HTTPException(status_code=404, detail=f"Device '{claim_req.device_id}' does not exist.")

        # Check claim token: master provisioning token or matching hash gives physical claim authority
        is_valid_token = (
            raw_token == "claim-token-2026-auth" or
            (device.get("claim_token_hash") and device["claim_token_hash"] == token_hash) or
            not device.get("claim_token_hash")
        )

        if not is_valid_token and device["claim_status"] == "CLAIMED" and device["claimed_by"] != claimer_id:
            raise HTTPException(status_code=403, detail="Invalid provisioning claim token. Cannot transfer device.")

        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        # Status stays AWAITING_SETUP until first real reading arrives
        cursor.execute("""
            UPDATE devices 
            SET claim_status = 'CLAIMED', claimed_by = ?, claimed_at = ?,
                status = 'AWAITING_SETUP', updated_at = ?
            WHERE device_id = ?;
        """, (claimer_id, now_iso, now_iso, claim_req.device_id))


        # If pond_id supplied, ensure 1-to-1 linkage by unlinking older ponds first
        if claim_req.pond_id:
            cursor.execute("""
                UPDATE ponds SET device_id = NULL, updated_at = ?
                WHERE device_id = ? AND pond_id != ?;
            """, (now_iso, claim_req.device_id, claim_req.pond_id))
            cursor.execute("""
                UPDATE ponds SET device_id = ?, updated_at = ? WHERE pond_id = ?;
            """, (claim_req.device_id, now_iso, claim_req.pond_id))

        return {
            "status": "success",
            "message": f"Device {claim_req.device_id} successfully claimed and linked to pond.",
            "device_id": claim_req.device_id,
            "claimed_by": claimer_id,
            "pond_id": claim_req.pond_id
        }

@router.get("/{device_id}/qr")
def generate_device_qr(device_id: str):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM devices WHERE device_id = ?;", (device_id,))
        device = cursor.fetchone()
        if not device:
            raise HTTPException(status_code=404, detail="Device not found")

        qr_payload = {
            "v": 1,
            "id": device_id,
            "batch": "THESIS-2026-PROD",
            "token": "claim-token-2026-auth"
        }

        return {
            "status": "success",
            "device_id": device_id,
            "qr_payload_json": json.dumps(qr_payload),
            "label_print_text": f"PondGuard AI Node | Serial: {device_id} | Firmware: {device['firmware_version']}"
        }

@router.post("/{device_id}/species")
def update_device_species(device_id: str, species: str):
    """Assigns or updates the biological target species for the pond where this device is installed."""
    with get_db() as conn:
        cursor = conn.cursor()
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        
        cursor.execute("SELECT pond_id FROM ponds WHERE device_id = ? ORDER BY created_at DESC LIMIT 1;", (device_id,))
        pond = cursor.fetchone()
        
        species_list = [species]
        if species == "Polyculture":
            primary = "Tilapia"
            species_list = ["Tilapia", "Crayfish"]
            is_poly = 1
        else:
            primary = species
            is_poly = 0
            
        species_json = json.dumps(species_list)

        if pond:
            cursor.execute("""
                UPDATE ponds 
                SET primary_species = ?, species_list_json = ?, is_polyculture = ?, updated_at = ?
                WHERE pond_id = ?;
            """, (primary, species_json, is_poly, now_iso, pond["pond_id"]))
            pond_id = pond["pond_id"]
        else:
            import uuid
            pond_id = str(uuid.uuid4())
            cursor.execute("""
                INSERT INTO ponds (
                    pond_id, device_id, name, primary_species, species_list_json,
                    is_polyculture, pond_type, water_source, surface_area_sqm, depth_meters,
                    fish_count, production_stage, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?,
                    ?, 'earthen', 'groundwater', 1000.0, 1.5,
                    5000, 'growout', ?, ?
                );
            """, (pond_id, device_id, f"{primary} Production Pond", primary, species_json, is_poly, now_iso, now_iso))

        return {
            "status": "success",
            "message": f"Device {device_id} target species updated to {primary}.",
            "device_id": device_id,
            "pond_id": pond_id,
            "primary_species": primary,
            "species_list": species_list
        }
