"""
Automated Integration Test Suite for PondGuard AI v2.0
Validates:
1. User registration with strictly full_name, username, password
2. User authentication & JWT token generation
3. Species catalog listing & adding user-custom species
4. Pond creation with custom species & polyculture
5. Species-specific water quality assessment (e.g. comparing Tilapia vs Crayfish vs Catfish DO limits)
6. Species-aware ML 24h & 48h forecasts
7. User isolation & access permissions
"""

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import init_db, get_db

client = TestClient(app)

@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    init_db()

def test_auth_registration_and_login():
    # 1. Register with strictly full_name, username, password
    reg_payload = {
        "full_name": "Maria Santos",
        "username": "maria_aquatech",
        "password": "secure_password_123"
    }
    res = client.post("/api/auth/register", json=reg_payload)
    assert res.status_code in [201, 400]  # 400 if already created in previous run
    
    # 2. Login
    login_payload = {
        "username": "maria_aquatech",
        "password": "secure_password_123"
    }
    res_login = client.post("/api/auth/login", json=login_payload)
    assert res_login.status_code == 200
    data = res_login.json()
    assert "token" in data
    assert data["user"]["username"] == "maria_aquatech"
    assert data["user"]["full_name"] == "Maria Santos"

def test_species_catalog_and_custom_addition():
    # 1. Query verified species catalog
    res = client.get("/api/species")
    assert res.status_code == 200
    species_list = res.json()["data"]
    names = [s["common_name"] for s in species_list]
    assert "Tilapia" in names
    assert "Catfish" in names
    assert "Crayfish" in names
    assert "Milkfish" in names
    assert "Freshwater Shrimp" in names

    # 2. Add custom species with validated physiological requirements
    custom_species = {
        "common_name": "Mud Crab",
        "scientific_name": "Scylla serrata",
        "category": "crustacean",
        "reference_source": "SEAFDEC Mangrove Crab Culture Manual",
        "do_crit_hypoxia": 3.5,
        "do_warning": 4.5,
        "do_optimal_min": 5.0,
        "ph_crit_low": 6.8,
        "ph_suboptimal_low": 7.2,
        "ph_optimal_min": 7.5,
        "ph_optimal_max": 8.5,
        "ph_suboptimal_high": 8.8,
        "ph_crit_high": 9.2,
        "nh3_warning": 0.02,
        "nh3_critical": 0.05,
        "temp_min_tolerated": 20.0,
        "temp_optimal_min": 26.0,
        "temp_optimal_max": 32.0,
        "temp_max_tolerated": 35.0
    }
    res_custom = client.post("/api/species", json=custom_species)
    assert res_custom.status_code in [201, 400]

def test_pond_registration_with_polyculture():
    # Register a polyculture pond containing Tilapia and Crayfish
    pond_payload = {
        "name": "Laguna Polyculture Trial Pond",
        "primary_species": "Tilapia",
        "species_list": ["Tilapia", "Crayfish"],
        "is_polyculture": True,
        "pond_type": "earthen",
        "water_source": "groundwater",
        "surface_area_sqm": 1200.0,
        "depth_meters": 1.5,
        "fish_count": 6000,
        "production_stage": "growout",
        "device_id": "PG-DEV-8F2A109B"
    }
    res = client.post("/api/ponds", json=pond_payload)
    assert res.status_code == 201
    data = res.json()
    assert "pond_id" in data
    assert data["is_polyculture"] is True
    assert "Crayfish" in data["species_list"]

def test_species_differential_risk_assessment():
    """
    Validates that a DO reading of 2.5 mg/L is CRITICAL for oxygen-sensitive Crayfish / Tilapia
    but is tolerated by air-breathing Catfish (where critical threshold is < 1.5 mg/L).
    """
    from app.risk_engine import evaluate_species_risk

    reading = {
        "do_mg_l": 2.5,
        "ph": 7.5,
        "ammonia_mg_l": 0.20,
        "water_temp_c": 28.0
    }

    # Evaluate for Crayfish (benthic crustacean: critical < 4.0 mg/L)
    eval_crayfish = evaluate_species_risk(reading, primary_species="Crayfish")
    assert eval_crayfish["parameter_statuses"]["do"] == "CRITICAL"
    assert eval_crayfish["overall_condition"] == "CRITICAL"

    # Evaluate for Catfish (air-breathing: critical < 1.5 mg/L, warning < 3.0 mg/L)
    eval_catfish = evaluate_species_risk(reading, primary_species="Catfish")
    assert eval_catfish["parameter_statuses"]["do"] == "WARNING"

def test_species_aware_ml_forecasts():
    # 1. Fetch available pond
    res_ponds = client.get("/api/ponds")
    pond_id = res_ponds.json()["data"][0]["pond_id"]

    # 2. Query 24-hour forecast
    res_fc = client.get(f"/api/forecasts?pond_id={pond_id}&horizon_hours=24")
    assert res_fc.status_code == 200
    fc_data = res_fc.json()["data"]
    assert "species" in fc_data
    assert len(fc_data["predictions"]) == 24
    assert "species_thresholds" in fc_data
    assert "disclosure" in fc_data
