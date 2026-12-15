from fastapi import APIRouter, HTTPException, Depends, Response, status
import uuid
import datetime
import threading
from app.database import get_db
from app.config import get_utc_now
from app.models import ReadingIngest
from app.risk_engine import evaluate_species_risk

router = APIRouter(prefix="/api/readings", tags=["readings"])

@router.post("", status_code=status.HTTP_201_CREATED)
def ingest_reading(reading: ReadingIngest, response: Response):
    reading_id = reading.id or str(uuid.uuid4())
    is_sim = 1 if reading.is_simulated else 0

    with get_db() as conn:
        cursor = conn.cursor()

        # 1. Deduplicate by reading ID only (the ESP32 ID encodes boot-session+sequence,
        #    so it is unique per session even when NTP is unavailable and timestamps fall back
        #    to 2026-01-01. Using device_id+timestamp would incorrectly reject new readings
        #    across sessions when the ESP32 clock is not synced.)
        cursor.execute("SELECT id FROM readings WHERE id = ?;", (reading_id,))
        existing = cursor.fetchone()

        if existing:
            response.status_code = status.HTTP_200_OK
            return {
                "status": "success",
                "mode": "offline",
                "message": "Duplicate reading safely deduplicated",
                "deduplicated": True,
                "reading_id": existing["id"],
                "calculation_source": "LOCAL_RULE_ENGINE",
                "alerts_triggered": []
            }

        # 2. Authoritative device-to-pond resolution:
        # Resolve device_id to its registered pond. Do not trust an unverified pond_id
        # supplied by an edge device message. If the device is not yet assigned to any pond,
        # pond_id remains NULL to prevent sensor data bleeding into unrelated ponds.
        cursor.execute("""
            SELECT pond_id, primary_species, species_list_json
            FROM ponds WHERE device_id = ?
            ORDER BY updated_at DESC, created_at DESC LIMIT 1;
        """, (reading.device_id,))
        pond_row = cursor.fetchone()

        if pond_row:
            pond_id = pond_row["pond_id"]
            primary_species = pond_row.get("primary_species") or "Tilapia"
            if pond_row.get("species_list_json"):
                try:
                    species_list = json.loads(pond_row["species_list_json"])
                except Exception:
                    species_list = [primary_species]
            else:
                species_list = [primary_species]
        else:
            pond_id = None
            primary_species = "Tilapia"
            species_list = ["Tilapia"]

        # 3. Store reading — OR IGNORE makes retried ESP32 POSTs idempotent
        now_utc_dt = get_utc_now()
        created_at_str = now_utc_dt.strftime("%Y-%m-%d %H:%M:%S")
        cursor.execute("""
            INSERT OR IGNORE INTO readings (
                id, device_id, pond_id, timestamp, do_mg_l, ph, ammonia_mg_l,
                ammonia_type, water_temp_c, battery_voltage_v, solar_current_ma,
                is_simulated, sync_status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?);
        """, (
            reading_id, reading.device_id, pond_id, reading.timestamp,
            reading.do_mg_l, reading.ph, reading.ammonia_mg_l, reading.ammonia_type,
            reading.water_temp_c, reading.battery_voltage_v, reading.solar_current_ma,
            is_sim, created_at_str
        ))

        # Safety net: if INSERT was silently ignored (race-condition duplicate)
        if cursor.rowcount == 0:
            response.status_code = status.HTTP_200_OK
            return {
                "status": "success",
                "mode": "offline",
                "message": "Duplicate reading safely deduplicated",
                "deduplicated": True,
                "reading_id": reading_id,
                "calculation_source": "LOCAL_RULE_ENGINE",
                "alerts_triggered": []
            }

        # Update or register device status and last_seen_at
        now_utc = now_utc_dt.isoformat()
        cursor.execute("""
            INSERT INTO devices (device_id, hardware_version, firmware_version, claim_status, status, last_seen_at, battery_voltage_v, solar_current_ma, updated_at)
            VALUES (?, 'ESP32-V1.2', '1.0.4', 'CLAIMED', 'ONLINE', ?, ?, ?, ?)
            ON CONFLICT(device_id) DO UPDATE SET
                status = 'ONLINE',
                last_seen_at = excluded.last_seen_at,
                battery_voltage_v = COALESCE(excluded.battery_voltage_v, devices.battery_voltage_v),
                solar_current_ma = COALESCE(excluded.solar_current_ma, devices.solar_current_ma),
                updated_at = excluded.updated_at;
        """, (reading.device_id, now_utc, reading.battery_voltage_v, reading.solar_current_ma, now_utc))

        # 4. Species-Specific Water Quality Assessment & Alert Generation
        assessment = evaluate_species_risk(
            reading.model_dump(),
            primary_species=primary_species,
            species_list=species_list
        )

        triggered_alerts = []
        if pond_id:
            for alert in assessment["alerts"]:
                alert_id = str(uuid.uuid4())
                now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
                cursor.execute("""
                    INSERT INTO alerts (
                        id, pond_id, device_id, species, reading_id, alert_type, severity,
                        trigger_value, threshold_value, scientific_rationale, recommended_action,
                        status, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?);
                """, (
                    alert_id, pond_id, reading.device_id, assessment["species_evaluated"],
                    reading_id, alert["alert_type"], alert["severity"],
                    alert["current_val"], alert["threshold_val"],
                    alert["scientific_rationale"], alert["recommended_action"],
                    now_iso, now_iso
                ))
                alert["id"] = alert_id
                triggered_alerts.append(alert)

        # ── Auto-refresh forecast every 10 real ESP32 readings ──────────
        if pond_id and not is_sim:
            try:
                cursor.execute(
                    "SELECT COUNT(*) as c FROM readings WHERE pond_id = ? AND is_simulated = 0;",
                    (pond_id,)
                )
                real_count = cursor.fetchone()["c"]
                if real_count >= 4 and real_count % 10 == 0:
                    t = threading.Thread(
                        target=_trigger_forecast_refresh,
                        args=(pond_id,),
                        daemon=True
                    )
                    t.start()
                    print(f"[FORECAST] Triggered auto-refresh at reading #{real_count} for pond {pond_id}.")
            except Exception as _fe:
                pass  # Non-critical: never block reading ingest

        measurements = {
            "ph": {
                "value": reading.ph,
                "unit": "pH",
                "status": assessment["parameter_statuses"].get("ph", "NORMAL")
            },
            "dissolved_oxygen": {
                "value": reading.do_mg_l,
                "unit": "mg/L",
                "status": assessment["parameter_statuses"].get("do", "NORMAL")
            },
            "ammonia": {
                "value": reading.ammonia_mg_l,
                "unit": "mg/L",
                "status": assessment["parameter_statuses"].get("toxic_nh3", "NORMAL"),
                "ammonia_type": reading.ammonia_type or "TAN",
                "calculated_toxic_nh3": assessment.get("calculated_toxic_nh3", 0.0)
            }
        }
        if reading.water_temp_c is not None:
            measurements["water_temperature"] = {
                "value": reading.water_temp_c,
                "unit": "°C",
                "status": assessment["parameter_statuses"].get("temp", "NORMAL")
            }

        return {
            "status": "success",
            "mode": "offline",
            "reading_id": reading_id,
            "species": primary_species,
            "overall_condition": assessment["overall_condition"],
            "measurements": measurements,
            "assessment_notes": assessment["assessment_notes"],
            "calculation_source": "LOCAL_RULE_ENGINE",
            "species_evaluated": assessment["species_evaluated"],
            "alerts_triggered": triggered_alerts
        }


def _trigger_forecast_refresh(pond_id: str):
    """Runs in a background thread to refresh the 24h forecast after every 10 readings."""
    try:
        from app.ml_service import ml_service
        with get_db() as conn:
            ml_service.get_or_create_24h_forecast(conn, pond_id, horizon_hours=24, force=True)
            print(f"[FORECAST] Auto-refreshed forecast for pond {pond_id} after 10 new readings.")
    except Exception as e:
        print(f"[FORECAST] Auto-refresh error for pond {pond_id}: {e}")

@router.post("/reset")
def reset_readings():
    """Wipes all readings, alerts, and forecast data to start clean at zero."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM readings;")
        cursor.execute("DELETE FROM alerts;")
        cursor.execute("DELETE FROM forecasts;")
        cursor.execute("DELETE FROM forecast_runs;")
        cursor.execute("DELETE FROM device_telemetry_queue;")
        cursor.execute("DELETE FROM sync_journal;")
        return {
            "status": "success",
            "message": "All readings, alerts, and forecast data purged. Database reset to zero for real hardware probes."
        }

@router.get("/dates")
def get_recorded_dates(pond_id: str = None):
    """Returns a list of distinct YYYY-MM-DD dates that have recorded sensor readings for this pond."""
    with get_db() as conn:
        cursor = conn.cursor()
        query = """
            SELECT DISTINCT substr(COALESCE(NULLIF(r.timestamp, ''), r.created_at), 1, 10) as record_date
            FROM readings r
            WHERE 1=1
        """
        params = []
        if pond_id:
            query += " AND r.pond_id = ?"
            params.append(pond_id)
        query += " ORDER BY record_date DESC;"
        cursor.execute(query, tuple(params))
        dates = [row["record_date"] for row in cursor.fetchall() if row["record_date"]]
        return {"status": "success", "dates": dates}


@router.get("/history")
def get_historical_readings(
    pond_id: str = None,
    date: str = None,
    period: str = "day"
):
    """
    Returns historical telemetry for a selected date and period ('day', 'week', 'month')
    along with min, max, avg summaries and overall water quality status.
    """
    with get_db() as conn:
        cursor = conn.cursor()

        if not date:
            cursor.execute("""
                SELECT substr(COALESCE(NULLIF(created_at, ''), timestamp), 1, 10) as latest_date
                FROM readings WHERE pond_id = ? ORDER BY rowid DESC LIMIT 1;
            """, (pond_id,))
            latest_row = cursor.fetchone()
            date = latest_row["latest_date"] if latest_row and latest_row["latest_date"] else datetime.date.today().isoformat()

        try:
            target_dt = datetime.datetime.strptime(date, "%Y-%m-%d").date()
        except Exception:
            target_dt = datetime.date.today()
            date = target_dt.isoformat()

        if period == "week":
            start_date_str = (target_dt - datetime.timedelta(days=6)).isoformat()
            end_date_str = target_dt.isoformat()
        elif period == "month":
            start_date_str = (target_dt - datetime.timedelta(days=29)).isoformat()
            end_date_str = target_dt.isoformat()
        else:
            start_date_str = date
            end_date_str = date

        query = """
            SELECT r.*, p.primary_species
            FROM readings r
            LEFT JOIN ponds p ON r.pond_id = p.pond_id
            WHERE 1=1
        """
        params = []
        if pond_id:
            query += " AND r.pond_id = ?"
            params.append(pond_id)

        query += """
              AND (
                substr(COALESCE(NULLIF(r.timestamp, ''), r.created_at), 1, 10) >= ?
                AND substr(COALESCE(NULLIF(r.timestamp, ''), r.created_at), 1, 10) <= ?
              )
            ORDER BY COALESCE(NULLIF(r.timestamp, ''), r.created_at) ASC;
        """
        params.extend([start_date_str, end_date_str])
        cursor.execute(query, tuple(params))
        rows = cursor.fetchall()

        if not rows:
            return {
                "status": "success",
                "has_data": False,
                "pond_id": pond_id,
                "selected_date": date,
                "period": period,
                "start_date": start_date_str,
                "end_date": end_date_str,
                "count": 0,
                "summary": None,
                "readings": []
            }

        ph_vals = [r["ph"] for r in rows if r["ph"] is not None]
        do_vals = [r["do_mg_l"] for r in rows if r["do_mg_l"] is not None]
        nh3_vals = [r["ammonia_mg_l"] for r in rows if r["ammonia_mg_l"] is not None]

        species = rows[0]["primary_species"] if rows[0]["primary_species"] else "Tilapia"

        avg_ph = round(sum(ph_vals) / len(ph_vals), 2) if ph_vals else None
        min_ph = round(min(ph_vals), 2) if ph_vals else None
        max_ph = round(max(ph_vals), 2) if ph_vals else None

        avg_do = round(sum(do_vals) / len(do_vals), 2) if do_vals else None
        min_do = round(min(do_vals), 2) if do_vals else None
        max_do = round(max(do_vals), 2) if do_vals else None

        avg_nh3 = round(sum(nh3_vals) / len(nh3_vals), 3) if nh3_vals else None
        min_nh3 = round(min(nh3_vals), 3) if nh3_vals else None
        max_nh3 = round(max(nh3_vals), 3) if nh3_vals else None

        status = "Good"
        if avg_do is not None and avg_do < 3.0:
            status = "Critical"
        elif (avg_do is not None and avg_do < 5.0) or (avg_ph is not None and (avg_ph < 6.5 or avg_ph > 8.5)) or (avg_nh3 is not None and avg_nh3 > 1.0):
            status = "Warning"

        summary = {
            "species": species,
            "reading_count": len(rows),
            "overall_status": status,
            "ph": {"avg": avg_ph, "min": min_ph, "max": max_ph, "status": "Good" if avg_ph and 6.5 <= avg_ph <= 8.5 else "Warning"},
            "do": {"avg": avg_do, "min": min_do, "max": max_do, "status": "Good" if avg_do and avg_do >= 5.0 else ("Warning" if avg_do and avg_do >= 3.0 else "Critical")},
            "ammonia": {"avg": avg_nh3, "min": min_nh3, "max": max_nh3, "status": "Good" if avg_nh3 and avg_nh3 <= 0.05 else ("Warning" if avg_nh3 and avg_nh3 <= 1.0 else "Critical")}
        }

        return {
            "status": "success",
            "has_data": True,
            "pond_id": pond_id,
            "selected_date": date,
            "period": period,
            "start_date": start_date_str,
            "end_date": end_date_str,
            "count": len(rows),
            "summary": summary,
            "readings": rows
        }


@router.get("")
def get_readings(
    pond_id: str = None,
    device_id: str = None,
    species: str = None,
    start_date: str = None,
    end_date: str = None,
    parameter: str = None,
    is_simulated: int = None,
    limit: int = 50
):
    with get_db() as conn:
        cursor = conn.cursor()
        # Order by created_at (server receipt time) — this is always accurate even when
        # the ESP32 NTP is unavailable and sensor timestamps fall back to 2026-01-01.
        query = """
            SELECT r.*, p.primary_species, p.name as pond_name
            FROM readings r
            LEFT JOIN ponds p ON r.pond_id = p.pond_id
            WHERE 1=1
        """
        params = []

        if device_id:
            query += " AND r.device_id = ?"
            params.append(device_id)
        if pond_id:
            query += " AND r.pond_id = ?"
            params.append(pond_id)
        if species:
            query += " AND (p.primary_species = ? OR p.species_list_json LIKE ?)"
            params.append(species)
            params.append(f"%{species}%")
        if start_date:
            query += " AND r.timestamp >= ?"
            params.append(start_date)
        if end_date:
            query += " AND r.timestamp <= ?"
            params.append(end_date)
        if is_simulated is not None:
            query += " AND r.is_simulated = ?"
            params.append(is_simulated)
        if parameter:
            param_lower = parameter.lower()
            if param_lower in ["do", "dissolved_oxygen"]:
                query += " AND r.do_mg_l IS NOT NULL"
            elif param_lower in ["ph"]:
                query += " AND r.ph IS NOT NULL"
            elif param_lower in ["ammonia", "nh3"]:
                query += " AND r.ammonia_mg_l IS NOT NULL"
            elif param_lower in ["temp", "temperature"]:
                query += " AND r.water_temp_c IS NOT NULL"

        # Use rowid DESC (insertion order) so the newest ESP32 UART packet is ALWAYS first,
        # even if the Raspberry Pi rebooted offline with an older clock before phone time sync.
        query += " ORDER BY r.rowid DESC LIMIT ?;"
        params.append(limit)

        cursor.execute(query, tuple(params))
        rows = cursor.fetchall()
        return {"status": "success", "count": len(rows), "data": rows}
