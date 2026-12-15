import requests
import json
import sqlite3
import time

BASE_URL = "http://127.0.0.1:8000"

def test_pond_persistence():
    print("=" * 60)
    print("Testing Pond Persistence & User Association")
    print("=" * 60)
    
    # 1. Register User A
    ts = int(time.time())
    user_a_username = f"user_a_{ts}"
    reg_a = requests.post(f"{BASE_URL}/api/auth/register", json={
        "full_name": "Farmer User A",
        "username": user_a_username,
        "password": "Password123!"
    })
    assert reg_a.status_code == 201, f"Reg A failed: {reg_a.text}"
    token_a = reg_a.json()["token"]
    user_a_id = reg_a.json()["user"]["id"]
    print(f"[1] Registered User A: {user_a_username} (ID: {user_a_id})")

    # 2. Register User B
    user_b_username = f"user_b_{ts}"
    reg_b = requests.post(f"{BASE_URL}/api/auth/register", json={
        "full_name": "Farmer User B",
        "username": user_b_username,
        "password": "Password123!"
    })
    assert reg_b.status_code == 201, f"Reg B failed: {reg_b.text}"
    token_b = reg_b.json()["token"]
    user_b_id = reg_b.json()["user"]["id"]
    print(f"[2] Registered User B: {user_b_username} (ID: {user_b_id})")

    # 3. Create Pond for User A
    pond_payload = {
        "user_id": user_a_id,
        "name": "User A Tilapia Pond Alpha",
        "primary_species": "Tilapia",
        "species_list": ["Tilapia"],
        "surface_area_sqm": 1200.0,
        "depth_meters": 1.8,
        "fish_count": 6000,
        "production_stage": "growout",
        "pond_type": "earthen",
        "water_source": "groundwater"
    }
    create_res = requests.post(
        f"{BASE_URL}/api/ponds",
        json=pond_payload,
        headers={"Authorization": f"Bearer {token_a}"}
    )
    assert create_res.status_code == 201, f"Create pond failed: {create_res.text}"
    created_pond = create_res.json()
    pond_id = created_pond["pond_id"]
    sync_status = created_pond["sync_status"]
    print(f"[3] Created Pond: '{created_pond['data']['name']}' (ID: {pond_id}, Sync: {sync_status})")

    # 4. Fetch Ponds for User A
    list_a_res = requests.get(
        f"{BASE_URL}/api/ponds?user_id={user_a_id}",
        headers={"Authorization": f"Bearer {token_a}"}
    )
    assert list_a_res.status_code == 200
    ponds_a = list_a_res.json()["data"]
    assert len(ponds_a) >= 1, f"Expected >= 1 pond for User A, got {len(ponds_a)}"
    assert any(p["pond_id"] == pond_id for p in ponds_a), "Created pond not in User A list"
    print(f"[4] User A successfully retrieved {len(ponds_a)} pond(s). Pond persisted!")

    # 5. Account Isolation Test: User B should NOT see User A's pond
    list_b_res = requests.get(
        f"{BASE_URL}/api/ponds?user_id={user_b_id}",
        headers={"Authorization": f"Bearer {token_b}"}
    )
    assert list_b_res.status_code == 200
    ponds_b = list_b_res.json()["data"]
    assert all(p["pond_id"] != pond_id for p in ponds_b), "User B saw User A's pond! Isolation failed."
    assert len(ponds_b) == 0, f"Expected 0 ponds for User B, got {len(ponds_b)}"
    print(f"[5] User B retrieved {len(ponds_b)} pond(s). Account isolation verified!")

    # 6. Verify directly in SQLite file
    conn = sqlite3.connect("database/pondguard.db")
    cursor = conn.cursor()
    cursor.execute("SELECT pond_id, user_id, name, sync_status FROM ponds WHERE pond_id = ?", (pond_id,))
    db_row = cursor.fetchone()
    assert db_row is not None, "Pond not found in SQLite file!"
    assert db_row[1] == user_a_id, f"Owner in DB ({db_row[1]}) does not match User A ID ({user_a_id})!"
    print(f"[6] Verified SQLite row in database/pondguard.db: Owner = {db_row[1]}, Sync = {db_row[3]}")
    conn.close()

    print("=" * 60)
    print("ALL TESTS PASSED! Pond persistence & user association verified.")
    print("=" * 60)

if __name__ == "__main__":
    test_pond_persistence()
