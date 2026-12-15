import urllib.request
import urllib.parse
import json
import uuid
import sys
import datetime

BASE_URL = "http://127.0.0.1:8000"

def get(endpoint):
    url = f"{BASE_URL}{endpoint}"
    req = urllib.request.Request(url)
    with urllib.request.urlopen(req, timeout=5) as res:
        return json.loads(res.read().decode('utf-8'))

def post(endpoint, data):
    url = f"{BASE_URL}{endpoint}"
    payload = json.dumps(data).encode('utf-8')
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=5) as res:
        return json.loads(res.read().decode('utf-8'))

print("=================================================================")
print("PondGuard AI — Offline-First System Verification Test Suite")
print("Thesis: Predictive Water Quality for Crayfish Ponds")
print("=================================================================\n")

# TEST 1: System Status
print("[TEST 1] Verifying System Status endpoint (/api/system/status)...")
sys_res = get("/api/system/status")
assert sys_res["status"] == "success", "Failed status check"
status_data = sys_res["system_status"]
print(f"  [OK] Server State: {status_data['server_state']} (Mode: {status_data['mode']})")
print(f"  [OK] Local Network IP: {status_data['local_network']['local_ip']} (Port: {status_data['local_network']['port']})")
print(f"  [OK] AP Gateway: {status_data['local_network']['ap_gateway_ip']}")
print(f"  [OK] Database: {status_data['database']['engine']} in {status_data['database']['journal_mode']} mode")
print(f"  [OK] Total Stored Readings: {status_data['database']['total_readings_stored']}")
print(f"  [OK] Rule Engine: {status_data['local_calculation_engine']['engine']} ({status_data['local_calculation_engine']['toxic_ammonia_model'][:30]}...)")
print(f"  [OK] Local ML Model: {status_data['local_ml_model']['model_name']} ({status_data['local_ml_model']['status']})")
print(f"  [OK] ML Horizon: {status_data['local_ml_model']['prediction_horizon_hours']}h (DO RMSE: {status_data['local_ml_model']['evaluation_metrics']['do_rmse']} mg/L)")

# TEST 2: Register a Crayfish Pond
print("\n[TEST 2] Ensuring a dedicated Crayfish Pond is configured...")
# Get existing ponds
ponds_res = get("/api/ponds")
crayfish_pond = None
for p in ponds_res.get("data", []):
    if p.get("primary_species") == "Crayfish":
        crayfish_pond = p
        break

if not crayfish_pond:
    pond_id = str(uuid.uuid4())
    create_pond_payload = {
        "pond_id": pond_id,
        "name": "Mountain Crayfish Alpha Pond",
        "primary_species": "Crayfish",
        "species_list_json": json.dumps(["Crayfish"]),
        "is_polyculture": False,
        "pond_type": "earthen",
        "water_source": "mountain_spring",
        "surface_area_sqm": 800.0,
        "depth_meters": 1.2,
        "fish_count": 3500,
        "production_stage": "growout",
        "stocking_density": 4.4,
        "region": "Benguet Highland, Philippines",
        "device_id": "PG-DEV-8F2A109B"
    }
    crayfish_pond = post("/api/ponds", create_pond_payload)["data"]
    print(f"  [OK] Created new Crayfish Pond: {crayfish_pond['name']} (ID: {crayfish_pond['pond_id']})")
else:
    print(f"  [OK] Using existing Crayfish Pond: {crayfish_pond['name']} (ID: {crayfish_pond['pond_id']})")

# TEST 3: Ingest Telemetry with Low DO for Crayfish (Hypoxia < 4.0 mg/L)
print("\n[TEST 3] Ingesting sensor reading with hypoxic DO (3.2 mg/L) for Crayfish...")
test_timestamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
reading_payload = {
    "id": f"test-read-{uuid.uuid4().hex[:8]}",
    "device_id": "PG-DEV-8F2A109B",
    "pond_id": crayfish_pond["pond_id"],
    "timestamp": test_timestamp,
    "do_mg_l": 3.2,
    "ph": 7.5,
    "ammonia_mg_l": 0.035,
    "ammonia_type": "TAN",
    "water_temp_c": 24.5,
    "is_simulated": False
}

ingest_res = post("/api/readings", reading_payload)
print("  [OK] Ingestion response received:")
print(f"    - Status: {ingest_res['status']}")
print(f"    - Mode: {ingest_res['mode']}")
print(f"    - Species: {ingest_res['species']}")
print(f"    - Overall Condition: {ingest_res['overall_condition']}")
print(f"    - Calculation Source: {ingest_res['calculation_source']}")
print(f"    - DO Status: {ingest_res['measurements']['dissolved_oxygen']['status']} ({ingest_res['measurements']['dissolved_oxygen']['value']} mg/L)")
print(f"    - pH Status: {ingest_res['measurements']['ph']['status']} ({ingest_res['measurements']['ph']['value']})")
print(f"    - Toxic NH3: {ingest_res['measurements']['ammonia']['calculated_toxic_nh3']} mg/L (Status: {ingest_res['measurements']['ammonia']['status']})")
print(f"    - Assessment Notes ({len(ingest_res['assessment_notes'])}):")
for note in ingest_res["assessment_notes"]:
    print(f"      * {note}")

assert ingest_res["overall_condition"] == "CRITICAL", "Crayfish DO < 4.0 mg/L must be CRITICAL"
assert ingest_res["mode"] == "offline", "Mode must be offline"
assert ingest_res["calculation_source"] == "LOCAL_RULE_ENGINE", "Source must be LOCAL_RULE_ENGINE"

# TEST 4: Idempotent Deduplication on Retried Reading
print("\n[TEST 4] Testing ESP32 network retry deduplication with exact same timestamp...")
dup_res = post("/api/readings", reading_payload)
print(f"  [OK] Deduplication Response: {dup_res.get('message')} (Deduplicated: {dup_res.get('deduplicated')})")
assert dup_res.get("deduplicated") is True, "Reading must be deduplicated"

# TEST 5: Machine Learning Forecast (24 Hours)
print("\n[TEST 5] Testing Offline 24-hour Machine Learning Forecast (/api/forecasts)...")
forecast_res = get(f"/api/forecasts?pond_id={crayfish_pond['pond_id']}&horizon_hours=24")
assert forecast_res["status"] == "success", "Forecast request failed"
fc_data = forecast_res["data"]
print(f"  [OK] Model Name: {fc_data['model_name']} ({fc_data['model_version']})")
print(f"  [OK] Calculation Source: {fc_data['calculation_source']}")
print(f"  [OK] Target Species: {fc_data['species']}")
print(f"  [OK] Predictions generated: {len(fc_data['predictions'])} hourly steps")
print(f"  [OK] Evaluation Metrics: DO RMSE = {fc_data['evaluation_metrics']['do_rmse']} {fc_data['evaluation_metrics']['units']}")
p1 = fc_data['predictions'][0]
print(f"  [OK] Horizon +1h: DO={p1['predicted_do']} mg/L, pH={p1['predicted_ph']}, NH3={p1['predicted_ammonia']} mg/L, Risk={p1['risk_level']}")
p24 = fc_data['predictions'][23]
print(f"  [OK] Horizon +24h: DO={p24['predicted_do']} mg/L, pH={p24['predicted_ph']}, NH3={p24['predicted_ammonia']} mg/L, Risk={p24['risk_level']}")

# TEST 6: Historical Filtering
print("\n[TEST 6] Testing Historical Readings Filtering...")
filter_res = get("/api/readings?species=Crayfish&limit=10")
print(f"  [OK] Filtered by species 'Crayfish': {filter_res['count']} records retrieved")
assert filter_res['count'] > 0, "Should have retrieved Crayfish records"

filter_do = get("/api/readings?parameter=do&limit=5")
print(f"  [OK] Filtered by parameter 'do': {filter_do['count']} records retrieved")

print("\n=================================================================")
print("ALL OFFLINE-FIRST ARCHITECTURE TESTS PASSED SUCCESSFULLY! (6/6)")
print("=================================================================")
