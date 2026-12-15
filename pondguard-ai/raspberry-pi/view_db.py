"""
PondGuard AI — SQLite Local Database Viewer & Query Tool
Run this script to inspect your local SQLite database tables, users, ponds, and sensor data.

Usage:
    py view_db.py          (Shows summary of all tables)
    py view_db.py users    (Shows all registered users)
    py view_db.py ponds    (Shows all registered aquaculture ponds)
    py view_db.py devices  (Shows all paired and detected ESP32 nodes)
    py view_db.py readings (Shows recent sensor telemetry readings)
    py view_db.py alerts   (Shows active and historical alerts)
"""

import sys
import sqlite3
from pathlib import Path

DB_FILE = Path(__file__).resolve().parent / "database" / "pondguard.db"

def get_connection():
    if not DB_FILE.exists():
        print(f"[!] Database file not found at: {DB_FILE}")
        sys.exit(1)
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn

def print_table(title, rows, columns):
    print("\n" + "=" * 70)
    print(f" {title} (Total: {len(rows)})")
    print("=" * 70)
    if not rows:
        print("  (Table is currently empty)")
        return
    
    # Calculate column widths
    col_widths = {col: len(col) for col in columns}
    for r in rows:
        for col in columns:
            val_str = str(r[col]) if r[col] is not None else "NULL"
            if len(val_str) > col_widths[col]:
                col_widths[col] = min(35, max(col_widths[col], len(val_str)))

    # Print header
    header_line = " | ".join(col.upper().ljust(col_widths[col]) for col in columns)
    print(header_line)
    print("-" * len(header_line))

    # Print rows
    for r in rows:
        row_str = " | ".join(
            (str(r[col]) if r[col] is not None else "NULL")[:35].ljust(col_widths[col])
            for col in columns
        )
        print(row_str)

def main():
    arg = sys.argv[1].lower() if len(sys.argv) > 1 else "summary"
    conn = get_connection()
    c = conn.cursor()

    print(f"\n[PondGuard AI Database File]: {DB_FILE.resolve()}")

    if arg == "users":
        c.execute("SELECT id, username, full_name, role, created_at FROM users ORDER BY created_at DESC;")
        rows = [dict(r) for r in c.fetchall()]
        print_table("Registered Users", rows, ["username", "full_name", "role", "id", "created_at"])

    elif arg == "ponds":
        c.execute("""
            SELECT pond_id, name, primary_species, device_id, pond_type, 
                   water_source, fish_count, surface_area_sqm, created_at 
            FROM ponds ORDER BY created_at DESC;
        """)
        rows = [dict(r) for r in c.fetchall()]
        print_table("Aquaculture Ponds", rows, ["name", "primary_species", "device_id", "pond_id", "fish_count"])

    elif arg == "devices":
        c.execute("SELECT device_id, hardware_version, firmware_version, claim_status, status, last_seen_at FROM devices;")
        rows = [dict(r) for r in c.fetchall()]
        print_table("Hardware Sensor Nodes", rows, ["device_id", "claim_status", "status", "last_seen_at"])

    elif arg == "readings":
        c.execute("""
            SELECT id, device_id, pond_id, timestamp, do_mg_l, ph, ammonia_mg_l, 
                   water_temp_c, battery_voltage_v, is_simulated 
            FROM readings ORDER BY timestamp DESC LIMIT 20;
        """)
        rows = [dict(r) for r in c.fetchall()]
        print_table("Latest Sensor Telemetry Readings", rows, ["device_id", "do_mg_l", "ph", "ammonia_mg_l", "water_temp_c", "timestamp"])

    elif arg == "alerts":
        c.execute("SELECT id, pond_id, species, alert_type, severity, trigger_value, status, created_at FROM alerts ORDER BY created_at DESC LIMIT 20;")
        rows = [dict(r) for r in c.fetchall()]
        print_table("Water Quality Risk Alerts", rows, ["species", "alert_type", "severity", "trigger_value", "status"])

    else:
        # Summary Overview
        tables = ["users", "ponds", "devices", "readings", "alerts", "species_catalog"]
        print("\n" + "=" * 50)
        print(" SQLite Database Table Summary")
        print("=" * 50)
        for tbl in tables:
            try:
                c.execute(f"SELECT COUNT(*) as count FROM {tbl};")
                count = c.fetchone()["count"]
                print(f"  * {tbl.ljust(18)}: {count} records")
            except Exception as e:
                print(f"  * {tbl.ljust(18)}: [Not initialized: {e}]")
        
        print("\nTo see table details, run:")
        print("  py view_db.py users")
        print("  py view_db.py ponds")
        print("  py view_db.py devices")
        print("  py view_db.py readings")
        print("  py view_db.py alerts")

    conn.close()

if __name__ == "__main__":
    main()
