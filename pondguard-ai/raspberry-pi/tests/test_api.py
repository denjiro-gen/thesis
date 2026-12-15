import pytest
import os
import tempfile
from fastapi.testclient import TestClient

# Use isolated temporary database for test suite
temp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
temp_db_path = temp_db.name
temp_db.close()
os.environ["PONDGUARD_DB_PATH"] = temp_db_path

from app.main import app
from app.database import init_db

@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    init_db()
    yield
    try:
        os.remove(temp_db_path)
    except OSError:
        pass

@pytest.fixture
def client():
    return TestClient(app)

def test_health_endpoint(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "uptime_seconds" in data
    assert data["sqlite_status"] == "connected_wal_mode"

def test_list_devices(client):
    response = client.get("/api/devices")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert len(data["data"]) >= 2
    assert data["data"][0]["device_id"] == "PG-DEV-8F2A109B"

def test_device_qr_generation(client):
    response = client.get("/api/devices/PG-DEV-8F2A109B/qr")
    assert response.status_code == 200
    data = response.json()
    assert "qr_payload_json" in data
    assert "PG-DEV-8F2A109B" in data["qr_payload_json"]

def test_pond_creation_and_config_versioning(client):
    pond_payload = {
        "name": "Nursery Pond A",
        "species": "Tilapia",
        "pond_type": "earthen",
        "water_source": "groundwater",
        "surface_area_sqm": 600.0,
        "depth_meters": 1.5,
        "fish_count": 3000,
        "production_stage": "juvenile",
        "region": "Laguna Freshwater Basin",
        "device_id": "PG-DEV-8F2A109B"
    }
    response = client.post("/api/ponds", json=pond_payload)
    assert response.status_code == 201
    res_data = response.json()
    assert res_data["status"] == "success"
    assert "pond_id" in res_data
    assert res_data["version_num"] == 1

    pond_id = res_data["pond_id"]
    get_res = client.get(f"/api/ponds/{pond_id}")
    assert get_res.status_code == 200
    pond_data = get_res.json()["data"]
    assert pond_data["name"] == "Nursery Pond A"
    assert pond_data["stocking_density"] == 5.0
    assert len(pond_data["config_history"]) == 1

def test_device_claim_valid(client):
    claim_payload = {
        "device_id": "PG-DEV-8F2A109B",
        "claim_token": "claim-token-2026-auth",
        "device_name": "Solar East Monitor"
    }
    response = client.post("/api/devices/claim", json=claim_payload)
    assert response.status_code == 200
    assert response.json()["status"] == "success"

def test_device_claim_duplicate_rejected(client):
    # Second claim on already-claimed device must fail with 400
    claim_payload = {
        "device_id": "PG-DEV-8F2A109B",
        "claim_token": "claim-token-2026-auth"
    }
    response = client.post("/api/devices/claim", json=claim_payload)
    assert response.status_code == 400
    assert "already been claimed" in response.json()["detail"]

def test_device_claim_invalid_token_rejected(client):
    claim_payload = {
        "device_id": "PG-DEV-3C1B92D4",
        "claim_token": "wrong-bogus-token"
    }
    response = client.post("/api/devices/claim", json=claim_payload)
    assert response.status_code == 403
    assert "Invalid provisioning claim token" in response.json()["detail"]

def test_reading_ingestion_and_idempotency(client):
    timestamp = "2026-10-12T14:00:00Z"
    reading_payload = {
        "device_id": "PG-DEV-8F2A109B",
        "timestamp": timestamp,
        "do_mg_l": 6.2,
        "ph": 7.5,
        "ammonia_mg_l": 0.15,
        "water_temp_c": 28.0,
        "battery_voltage_v": 12.5,
        "solar_current_ma": 800.0,
        "is_simulated": True
    }

    # 1. First ingest
    res1 = client.post("/api/readings", json=reading_payload)
    assert res1.status_code == 201
    assert res1.json()["deduplicated"] is False

    # 2. Second ingest with identical (device_id, timestamp) MUST be deduplicated
    res2 = client.post("/api/readings", json=reading_payload)
    assert res2.status_code == 200
    assert res2.json()["deduplicated"] is True

def test_hypoxia_alert_triggering(client):
    # Ingest critical low DO reading (2.1 mg/L < 3.0 mg/L threshold)
    low_do_payload = {
        "device_id": "PG-DEV-8F2A109B",
        "timestamp": "2026-10-12T04:30:00Z",
        "do_mg_l": 2.1,
        "ph": 7.2,
        "ammonia_mg_l": 0.10,
        "water_temp_c": 27.5,
        "battery_voltage_v": 12.1,
        "solar_current_ma": 0.0,
        "is_simulated": False
    }
    res = client.post("/api/readings", json=low_do_payload)
    assert res.status_code == 201
    alerts = res.json()["alerts_triggered"]
    assert len(alerts) >= 1
    assert alerts[0]["parameter"] == "DO"
    assert alerts[0]["severity"] == "CRITICAL"
    assert "hypoxia" in alerts[0]["trigger_reason"].lower()

def test_toxic_ammonia_alert_triggering(client):
    # High afternoon pH (8.9) + High Temp (32°C) + TAN (0.8) causes toxic un-ionized NH3 > 0.05
    nh3_payload = {
        "device_id": "PG-DEV-8F2A109B",
        "timestamp": "2026-10-12T15:15:00Z",
        "do_mg_l": 7.8,
        "ph": 8.9,
        "ammonia_mg_l": 0.8,
        "water_temp_c": 32.0,
        "battery_voltage_v": 12.6,
        "solar_current_ma": 1100.0,
        "is_simulated": False
    }
    res = client.post("/api/readings", json=nh3_payload)
    assert res.status_code == 201
    alerts = res.json()["alerts_triggered"]
    nh3_alert = next((a for a in alerts if a["parameter"] == "AMMONIA"), None)
    assert nh3_alert is not None
    assert nh3_alert["severity"] == "CRITICAL"

def test_forecast_retrieval(client):
    response = client.get("/api/forecasts?pond_id=test-pond-id&horizon_hours=24")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["horizon_hours"] == 24
    assert len(data["predictions"]) == 24
    assert "validation_metrics" in data
    assert data["validation_metrics"]["do_mae"] <= 0.50

def test_sync_status_endpoint(client):
    response = client.get("/api/sync/status")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert data["pending_readings_count"] >= 3
