"""
PondGuard AI -- Train From Real Database
========================================
CLI and script to run the real-data ML training pipeline directly
from the SQLite sensor readings table.

Usage:
    python train_from_db.py [--pond-id <uuid>] [--all] [--db <path>]

Evaluates model vs persistence baseline with chronological splits,
computes calibrated empirical prediction intervals, and saves
the model along with complete evaluation metadata.
"""

import os
import sys
import argparse
import sqlite3
import json

# Ensure parent and ml dirs are on python path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(CURRENT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from ml.pipeline import train_pond_model, load_real_readings, MIN_READINGS_FOR_TRAINING

DEFAULT_DB_PATH = os.path.join(PARENT_DIR, "database", "pondguard.db")


def get_db_connection(db_path: str = DEFAULT_DB_PATH) -> sqlite3.Connection:
    if not os.path.exists(db_path):
        raise FileNotFoundError(f"Database not found at: {db_path}")
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn


def list_ponds(conn: sqlite3.Connection):
    cursor = conn.cursor()
    cursor.execute("""
        SELECT pond_id, name, primary_species, device_id, 
               (SELECT COUNT(*) FROM readings WHERE readings.pond_id = ponds.pond_id AND is_simulated = 0) as real_readings_count
        FROM ponds
        ORDER BY created_at ASC;
    """)
    return cursor.fetchall()


def train_single_pond(conn: sqlite3.Connection, pond_id: str, species: str = "Tilapia") -> dict:
    print(f"\n========================================================")
    print(f"Training ML Model for Pond: {pond_id} (Species: {species})")
    print(f"========================================================")
    
    result = train_pond_model(conn, pond_id=pond_id, species_label=species)
    if not result.get("success"):
        print(f"[FAILED] {result.get('reason')}")
        return result

    print("\n--- Model Evaluation Summary ---")
    metrics = result.get("metrics", {})
    coverage = result.get("coverage", {})
    
    print(f"Confidence Level : {result.get('confidence_label')} ({coverage.get('avg_80pct')}%)")
    print(f"Explanation      : {result.get('confidence_explanation')}")
    print(f"Sample Sizes     : Train={result.get('n_train')}, Val={result.get('n_val')}, Test={result.get('n_test')}")
    print(f"DO Metrics       : MAE={metrics.get('do', {}).get('mae')} mg/L, RMSE={metrics.get('do', {}).get('rmse')} mg/L, R2={metrics.get('do', {}).get('r2')}")
    print(f"pH Metrics       : MAE={metrics.get('ph', {}).get('mae')}, RMSE={metrics.get('ph', {}).get('rmse')}, R2={metrics.get('ph', {}).get('r2')}")
    print(f"Ammonia Metrics  : MAE={metrics.get('nh3', {}).get('mae')} mg/L, RMSE={metrics.get('nh3', {}).get('rmse')} mg/L, R2={metrics.get('nh3', {}).get('r2')}")
    print(f"Persistence Skill: {metrics.get('skill_score_pct')}% vs naive baseline")
    print(f"80% Cov. (Val)   : DO={coverage.get('do_80pct')}%, pH={coverage.get('ph_80pct')}%, NH3={coverage.get('nh3_80pct')}%")
    return result


def main():
    parser = argparse.ArgumentParser(description="Train PondGuard AI ML model from SQLite readings.")
    parser.add_argument("--pond-id", type=str, help="Specific pond ID to train")
    parser.add_argument("--all", action="store_true", help="Train for all ponds in database")
    parser.add_argument("--db", type=str, default=DEFAULT_DB_PATH, help="Path to SQLite database")
    args = parser.parse_args()

    conn = get_db_connection(args.db)
    try:
        ponds = list_ponds(conn)
        if not ponds:
            print("[INFO] No ponds found in database.")
            return

        print(f"[INFO] Found {len(ponds)} pond(s) in database:")
        for p in ponds:
            print(f"  - [{p['pond_id']}] {p['name']} ({p['primary_species']}) -- {p['real_readings_count']} real readings")

        if args.pond_id:
            target = next((p for p in ponds if p["pond_id"] == args.pond_id), None)
            species = target["primary_species"] if target else "Tilapia"
            train_single_pond(conn, args.pond_id, species)
        elif args.all:
            for p in ponds:
                train_single_pond(conn, p["pond_id"], p["primary_species"] or "Tilapia")
        else:
            # Default to first pond with real readings, or first pond
            target = next((p for p in ponds if p["real_readings_count"] >= MIN_READINGS_FOR_TRAINING), ponds[0])
            train_single_pond(conn, target["pond_id"], target["primary_species"] or "Tilapia")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
