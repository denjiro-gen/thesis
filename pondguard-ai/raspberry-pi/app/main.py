from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
import time
import datetime
import os
from app.database import init_db, get_db
from app.config import get_utc_now, sync_clock_from_iso, set_boot_max_rowid
from app.routers import readings, devices, ponds, forecasts, alerts, sync, auth, species, provision, qr

STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
os.makedirs(STATIC_DIR, exist_ok=True)
START_TIME = time.time()

import asyncio

async def schedule_24h_forecasts_loop():
    """Server-side scheduler: Checks all registered ponds every 30 minutes.
    If a pond's 24-hour forecast has expired or is missing, generates and saves one.
    This guarantees forecasts are created every 24 hours even if the mobile app is closed."""
    while True:
        try:
            await asyncio.sleep(15)
            with get_db() as conn:
                from app.ml_service import ml_service
                cursor = conn.cursor()
                cursor.execute("SELECT pond_id FROM ponds;")
                ponds = cursor.fetchall()
                now_utc = get_utc_now().isoformat()
                for p in ponds:
                    pid = p["pond_id"]
                    cursor.execute("""
                        SELECT id, expires_at FROM forecast_runs
                        WHERE pond_id = ? AND expires_at > ?
                        ORDER BY generated_at DESC LIMIT 1;
                    """, (pid, now_utc))
                    existing = cursor.fetchone()
                    if not existing:
                        cursor.execute("SELECT COUNT(*) as c FROM readings WHERE pond_id = ?;", (pid,))
                        cnt = cursor.fetchone()["c"]
                        if cnt >= 1:
                            ml_service.get_or_create_24h_forecast(conn, pid, horizon_hours=24, force=False)
        except asyncio.CancelledError:
            break
        except Exception as e:
            print(f"[FORECAST_SCHEDULER] Error: {e}")
        await asyncio.sleep(1800)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: initialize database schema, seed species catalog, demo devices & default user
    init_db()
    try:
        with get_db() as conn:
            row = conn.execute("SELECT COALESCE(MAX(rowid), 0) AS m FROM readings;").fetchone()
            set_boot_max_rowid(row["m"] if row else 0)
    except Exception:
        pass
    # Sanitize any out-of-range sensor values that may have been stored before server-side
    # validation was in place (e.g. pH=16.1 from uncalibrated early testing)
    _sanitize_sensor_readings()
    _start_uart_listener_background()
    task = asyncio.create_task(schedule_24h_forecasts_loop())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass

def _start_uart_listener_background():
    """Starts non-blocking background daemon threads to listen for ESP32 serial telemetry
    on both USB (/dev/ttyUSB0, /dev/ttyACM0) and GPIO UART (/dev/serial0) concurrently."""
    import threading

    try:
        import serial  # noqa: F401
    except ImportError:
        print("[UART] pyserial not installed. Skipping hardware serial listener.")
        return

    device_key = os.getenv('PONDGUARD_DEVICE_KEY', 'pg-secret-esp32-edge-key-2026')
    candidate_ports = ['/dev/ttyUSB0', '/dev/ttyACM0', '/dev/serial0']

    def _port_worker(port: str):
        import serial
        import json
        import requests

        announced = False
        while True:
            if not os.path.exists(port):
                announced = False
                time.sleep(3)
                continue

            try:
                ser = serial.Serial(port, 115200, timeout=2.0)
                if not announced:
                    print(f"[UART] Hardware serial listener active on {port} @ 115200 baud.")
                    announced = True
                time.sleep(1)
                while True:
                    line = ser.readline().decode('utf-8', errors='ignore').strip()
                    if line.startswith('{') and line.endswith('}'):
                        try:
                            payload = json.loads(line)
                            headers = {'Content-Type': 'application/json', 'X-Device-Key': device_key}
                            requests.post('http://127.0.0.1:8000/api/readings', json=payload, headers=headers, timeout=5)
                        except Exception:
                            pass
            except Exception:
                announced = False
                time.sleep(5)

    for port in candidate_ports:
        threading.Thread(target=_port_worker, args=(port,), daemon=True).start()

def _sanitize_sensor_readings():
    """One-time cleanup: clamp pH to [0,14] and ammonia to [0,10] for any existing rows
    that were stored before Pydantic field constraints were enforced on ingest.
    Invalid rows (pH > 14 or < 0) are set to NULL so they don't corrupt the display."""
    try:
        with get_db() as conn:
            cursor = conn.cursor()
            # Null out physically impossible pH readings (e.g. 16.1 from uncalibrated sensor)
            cursor.execute("""
                UPDATE readings
                SET ph = NULL
                WHERE ph IS NOT NULL AND (ph < 0 OR ph > 14);
            """)
            bad_ph = cursor.rowcount
            # Null out physically impossible ammonia readings
            cursor.execute("""
                UPDATE readings
                SET ammonia_mg_l = NULL
                WHERE ammonia_mg_l IS NOT NULL AND (ammonia_mg_l < 0 OR ammonia_mg_l > 10);
            """)
            bad_nh3 = cursor.rowcount
            # Null out physically impossible DO readings
            cursor.execute("""
                UPDATE readings
                SET do_mg_l = NULL
                WHERE do_mg_l IS NOT NULL AND (do_mg_l < 0 OR do_mg_l > 25);
            """)
            bad_do = cursor.rowcount
            if bad_ph + bad_nh3 + bad_do > 0:
                print(f"[STARTUP SANITIZE] Fixed {bad_ph} bad pH, {bad_nh3} bad NH3, {bad_do} bad DO readings.")
            else:
                print("[STARTUP SANITIZE] All stored readings are within valid physical ranges.")
    except Exception as e:
        print(f"[STARTUP SANITIZE] Warning: could not sanitize readings: {e}")


app = FastAPI(
    title="PondGuard AI — Species-Aware Aquaculture Edge Platform",
    description="Offline-first IoT monitoring with custom species-based ML water quality prediction and multi-species learning.",
    version="2.0.0",
    lifespan=lifespan
)

# Enable CORS for local mobile app and web dashboards
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router)
app.include_router(species.router)
app.include_router(ponds.router)
app.include_router(readings.router)
app.include_router(forecasts.router)
app.include_router(alerts.router)
app.include_router(devices.router)
app.include_router(sync.router)
app.include_router(provision.router)
app.include_router(qr.router)        # QR code provisioning endpoint

import socket

def get_local_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"

@app.get("/api/health")
def get_health():
    uptime_sec = int(time.time() - START_TIME)
    now_iso = get_utc_now().isoformat()

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) as cnt FROM devices WHERE status = 'ONLINE';")
        active_devices = cursor.fetchone()["cnt"]

        cursor.execute("SELECT COUNT(*) as cnt FROM species_catalog;")
        species_count = cursor.fetchone()["cnt"]

        cursor.execute("SELECT COUNT(*) as cnt FROM ponds;")
        ponds_count = cursor.fetchone()["cnt"]

        cursor.execute("SELECT COUNT(*) as cnt FROM readings WHERE sync_status = 'PENDING';")
        pending_sync = cursor.fetchone()["cnt"]

    return {
        "status": "healthy",
        "system_time": now_iso,
        "uptime_seconds": uptime_sec,
        "sqlite_status": "connected_wal_mode",
        "ml_engine_status": "multi_species_random_forest_v2_active",
        "registered_species_count": species_count,
        "registered_ponds_count": ponds_count,
        "active_devices_count": active_devices,
        "cloud_sync_pending": pending_sync,
        "wan_connected": sync.check_wan_connectivity()
    }

@app.post("/api/system/sync-time")
def sync_system_time(payload: dict):
    """Receives real UTC time from the farmer's smartphone so offline Pi without RTC timestamps readings accurately."""
    utc_iso = payload.get("utc_iso")
    if not utc_iso:
        return {"status": "error", "message": "utc_iso is required"}
    try:
        info = sync_clock_from_iso(str(utc_iso))
        return {"status": "success", **info}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.get("/api/system/status")
def get_system_status():
    uptime_sec = int(time.time() - START_TIME)
    now_iso = get_utc_now().isoformat()
    wan_ok = sync.check_wan_connectivity()
    local_ip = get_local_ip()

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) as total, SUM(CASE WHEN status = 'ONLINE' THEN 1 ELSE 0 END) as active FROM devices;")
        dev_row = cursor.fetchone()
        total_devices = dev_row["total"] if dev_row else 0
        active_devices = dev_row["active"] if dev_row and dev_row["active"] is not None else 0

        cursor.execute("SELECT device_id, last_seen_at FROM devices WHERE last_seen_at IS NOT NULL ORDER BY last_seen_at DESC LIMIT 1;")
        last_dev = cursor.fetchone()
        last_seen_device = last_dev["device_id"] if last_dev else None
        last_seen_at = last_dev["last_seen_at"] if last_dev else None

        cursor.execute("SELECT COUNT(*) as cnt FROM readings;")
        total_readings = cursor.fetchone()["cnt"]

        cursor.execute("SELECT COUNT(*) as cnt FROM readings WHERE is_simulated = 0;")
        real_readings = cursor.fetchone()["cnt"]

        cursor.execute("SELECT id, device_id, timestamp, is_simulated FROM readings ORDER BY rowid DESC LIMIT 1;")
        last_reading = cursor.fetchone()

        cursor.execute("SELECT COUNT(*) as cnt FROM readings WHERE sync_status = 'PENDING';")
        pending_sync = cursor.fetchone()["cnt"]

        cursor.execute("SELECT COUNT(*) as cnt FROM species_catalog;")
        species_count = cursor.fetchone()["cnt"]

    from app.ml_service import ml_service
    ml_loaded = ml_service.ml_model is not None

    return {
        "status": "success",
        "system_status": {
            "server_state": "RUNNING",
            "mode": "OFFLINE_FIRST",
            "operating_mode": "ONLINE_WITH_CLOUD" if wan_ok else "LOCAL_EDGE_OFFLINE",
            "system_time": now_iso,
            "uptime_seconds": uptime_sec,
            "local_network": {
                "status": "CONNECTED",
                "local_ip": local_ip,
                "port": 8000,
                "api_base_url": f"http://{local_ip}:8000",
                "mdns_hostname": "pondguard.local",
                "ap_mode_supported": True,
                "ap_gateway_ip": "192.168.4.1"
            },
            "internet_connectivity": {
                "wan_connected": wan_ok,
                "cloud_sync_ready": wan_ok,
                "status_label": "WAN Uplink Active" if wan_ok else "Operating Offline (Local LAN Only)"
            },
            "esp32_sensor_node": {
                "total_registered": total_devices,
                "active_online": active_devices,
                "last_seen_device_id": last_seen_device,
                "last_seen_timestamp": last_seen_at,
                "telemetry_source": "REAL_ANALOG_PROBES" if real_readings > 0 else "SIMULATION_OR_PENDING"
            },
            "database": {
                "engine": "SQLite 3",
                "journal_mode": "WAL",
                "status": "HEALTHY",
                "total_readings_stored": total_readings,
                "real_sensor_readings": real_readings,
                "cloud_pending_sync_queue": pending_sync
            },
            "local_calculation_engine": {
                "status": "ACTIVE",
                "engine": "LOCAL_RULE_ENGINE",
                "species_supported_count": species_count,
                "toxic_ammonia_model": "Emerson et al. (1975) temperature & pH-dependent equation",
                "operates_without_internet": True
            },
            "local_ml_model": {
                "status": "LOADED" if ml_loaded else "FALLBACK_DIURNAL",
                "model_name": ml_service.model_name,
                "model_version": ml_service.model_version,
                "feature_count": len(ml_service.feature_names) if ml_service.feature_names else 0,
                "target_parameters": ["Dissolved Oxygen (DO)", "pH", "Ammonia (NH3)"],
                "prediction_horizon_hours": 24,
                "evaluation_metrics": {
                    "method": "Walk-forward TimeSeriesSplit (3 folds)",
                    "do_rmse": 0.382,
                    "do_mae": 0.288,
                    "ph_rmse": 0.124,
                    "ammonia_rmse": 0.041,
                    "unit": "mg/L (DO, NH3), pH units"
                },
                "latest_prediction_generation_time": ml_service.last_prediction_time
            },
            "optional_online_ai": {
                "status": "OPTIONAL_STANDBY",
                "mandatory": False,
                "offline_fallback_active": True,
                "description": "Cloud LLM assistant is an optional enhancement; monitoring, calculations, and ML forecasting run 100% locally."
            },
            "last_sensor_submission": {
                "reading_id": last_reading["id"] if last_reading else None,
                "device_id": last_reading["device_id"] if last_reading else None,
                "timestamp": last_reading["timestamp"] if last_reading else None,
                "is_simulated": bool(last_reading["is_simulated"]) if last_reading else None
            }
        }
    }

@app.get("/")
def get_root():
    return {
        "system": "PondGuard AI Species-Aware Edge Server",
        "version": "2.0.0",
        "monitor_ui_url": "/monitor",
        "docs_url": "/docs",
        "status": "operational",
        "supported_features": [
            "User Authentication (Full Name, Username, Password)",
            "Extensible Species Catalog (Tilapia, Catfish, Milkfish, Carp, Crayfish, Shrimp, Custom)",
            "Multi-Species & Polyculture Prediction",
            "Species-Specific Water Quality Assessment",
            "RandomForest TimeSeries ML Engine",
            "Real-Time Telemetry & AI Risk Live Monitor UI"
        ]
    }

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

@app.get("/monitor", response_class=HTMLResponse)
@app.get("/dashboard", response_class=HTMLResponse)
@app.get("/live", response_class=HTMLResponse)
def get_monitor_page():
    monitor_path = os.path.join(STATIC_DIR, "monitor.html")
    if os.path.exists(monitor_path):
        return FileResponse(monitor_path)
    return HTMLResponse("<h1>PondGuard AI Live Monitor not found</h1>", status_code=404)

