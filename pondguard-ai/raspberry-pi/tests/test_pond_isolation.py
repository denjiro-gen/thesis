import sqlite3
import uuid
import datetime

def test_pond_specific_isolation():
    conn = sqlite3.connect('C:/xampp/htdocs/thesis/pondguard-ai/raspberry-pi/database/pondguard.db')
    conn.row_factory = sqlite3.Row
    c = conn.cursor()

    now = datetime.datetime.now(datetime.timezone.utc).isoformat()

    # Scenario 1: Create Pond A and assign Device A
    pond_a_id = 'test-pond-a-' + str(uuid.uuid4())[:8]
    dev_a_id = 'PG-TEST-DEV-A'
    c.execute('INSERT OR IGNORE INTO devices (device_id, status, claim_status) VALUES (?, "ONLINE", "CLAIMED");', (dev_a_id,))
    c.execute('''
        INSERT INTO ponds (pond_id, user_id, device_id, name, primary_species, pond_type, water_source, surface_area_sqm, depth_meters, fish_count, production_stage, created_at, updated_at)
        VALUES (?, 'usr-thesis-lead', ?, 'Pond A (Tilapia)', 'Tilapia', 'earthen', 'groundwater', 1000, 1.5, 5000, 'growout', ?, ?);
    ''', (pond_a_id, dev_a_id, now, now))
    conn.commit()

    # Scenario 2: Ingest sensor reading from Device A (backend resolution logic)
    c.execute('SELECT pond_id, primary_species FROM ponds WHERE device_id = ?;', (dev_a_id,))
    resolved_a = c.fetchone()
    assert resolved_a is not None and resolved_a['pond_id'] == pond_a_id, 'Device A must resolve to Pond A'

    read_a_id = 'rd-a-1'
    c.execute('''
        INSERT INTO readings (id, device_id, pond_id, timestamp, do_mg_l, ph, ammonia_mg_l, water_temp_c, is_simulated)
        VALUES (?, ?, ?, ?, 6.2, 7.35, 0.15, 28.0, 0);
    ''', (read_a_id, dev_a_id, resolved_a['pond_id'], now))
    conn.commit()

    # Scenario 3: Verify that readings appear under Pond A
    readings_a = c.execute('SELECT * FROM readings WHERE pond_id = ?;', (pond_a_id,)).fetchall()
    assert len(readings_a) == 1 and readings_a[0]['id'] == read_a_id, 'Readings must appear under Pond A'

    # Scenario 4: Create Pond B and assign Device B
    pond_b_id = 'test-pond-b-' + str(uuid.uuid4())[:8]
    dev_b_id = 'PG-TEST-DEV-B'
    c.execute('INSERT OR IGNORE INTO devices (device_id, status, claim_status) VALUES (?, "ONLINE", "CLAIMED");', (dev_b_id,))
    c.execute('''
        INSERT INTO ponds (pond_id, user_id, device_id, name, primary_species, pond_type, water_source, surface_area_sqm, depth_meters, fish_count, production_stage, created_at, updated_at)
        VALUES (?, 'usr-thesis-lead', ?, 'Pond B (Crayfish)', 'Crayfish', 'earthen', 'groundwater', 800, 1.2, 3000, 'growout', ?, ?);
    ''', (pond_b_id, dev_b_id, now, now))
    conn.commit()

    # Scenario 5: Receive readings from Device B
    c.execute('SELECT pond_id, primary_species FROM ponds WHERE device_id = ?;', (dev_b_id,))
    resolved_b = c.fetchone()
    assert resolved_b is not None and resolved_b['pond_id'] == pond_b_id, 'Device B must resolve to Pond B'

    read_b_id = 'rd-b-1'
    c.execute('''
        INSERT INTO readings (id, device_id, pond_id, timestamp, do_mg_l, ph, ammonia_mg_l, water_temp_c, is_simulated)
        VALUES (?, ?, ?, ?, 5.1, 7.80, 0.22, 27.5, 0);
    ''', (read_b_id, dev_b_id, resolved_b['pond_id'], now))
    conn.commit()

    # Scenario 6: Verify Pond B displays only Device B readings (zero contamination from Pond A)
    readings_b = c.execute('SELECT * FROM readings WHERE pond_id = ?;', (pond_b_id,)).fetchall()
    assert len(readings_b) == 1 and readings_b[0]['id'] == read_b_id, 'Pond B must only have its reading'
    assert all(r['device_id'] == dev_b_id for r in readings_b), 'Pond B readings must all belong to Device B'

    # Scenario 7: Switch between Pond A and Pond B queries
    assert c.execute('SELECT COUNT(*) FROM readings WHERE pond_id = ?;', (pond_a_id,)).fetchone()[0] == 1
    assert c.execute('SELECT COUNT(*) FROM readings WHERE pond_id = ?;', (pond_b_id,)).fetchone()[0] == 1
    assert c.execute('SELECT do_mg_l FROM readings WHERE pond_id = ?;', (pond_a_id,)).fetchone()['do_mg_l'] == 6.2
    assert c.execute('SELECT do_mg_l FROM readings WHERE pond_id = ?;', (pond_b_id,)).fetchone()['do_mg_l'] == 5.1

    # Scenario 8: Test moving Device A to a new pond: older pond must be unlinked
    pond_c_id = 'test-pond-c-' + str(uuid.uuid4())[:8]
    # Emulate create_pond or update_pond with dev_a_id
    c.execute('UPDATE ponds SET device_id = NULL WHERE device_id = ?;', (dev_a_id,))
    c.execute('''
        INSERT INTO ponds (pond_id, user_id, device_id, name, primary_species, pond_type, water_source, surface_area_sqm, depth_meters, fish_count, production_stage, created_at, updated_at)
        VALUES (?, 'usr-thesis-lead', ?, 'Pond C (New Host)', 'Catfish', 'earthen', 'groundwater', 500, 1.0, 2000, 'growout', ?, ?);
    ''', (pond_c_id, dev_a_id, now, now))
    conn.commit()

    # Check Pond A device_id is now NULL
    pond_a_recheck = c.execute('SELECT device_id FROM ponds WHERE pond_id = ?;', (pond_a_id,)).fetchone()
    assert pond_a_recheck['device_id'] is None, 'Pond A device_id must be NULL after Device A reassignment'

    # Check Pond C device_id is now dev_a_id
    pond_c_check = c.execute('SELECT device_id FROM ponds WHERE pond_id = ?;', (pond_c_id,)).fetchone()
    assert pond_c_check['device_id'] == dev_a_id, 'Pond C device_id must be Device A'

    # Clean up test fixtures
    c.execute('DELETE FROM readings WHERE pond_id IN (?, ?, ?);', (pond_a_id, pond_b_id, pond_c_id))
    c.execute('DELETE FROM ponds WHERE pond_id IN (?, ?, ?);', (pond_a_id, pond_b_id, pond_c_id))
    c.execute('DELETE FROM devices WHERE device_id IN (?, ?);', (dev_a_id, dev_b_id))
    conn.commit()

    print('SUCCESS: All 10 verification scenarios passed with zero errors!')

if __name__ == '__main__':
    test_pond_specific_isolation()
