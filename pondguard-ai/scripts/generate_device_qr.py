#!/usr/bin/env python3
"""
PondGuard AI — Administrative Device Provisioning & QR Generator
Generates secure one-time claim tokens, SHA-256 hashes, and printable QR label manifests.
"""

import os
import sys
import json
import secrets
import hashlib
import argparse

def generate_device_manifest(batch_id: str, count: int = 5):
    devices = []
    print(f"=== PondGuard AI Device Provisioning Manifest: Batch {batch_id} ===")
    print(f"Generating {count} cryptographically authenticated hardware nodes...\n")

    for i in range(1, count + 1):
        dev_id = f"PG-DEV-{secrets.token_hex(4).upper()}"
        claim_token = secrets.token_urlsafe(16)
        token_hash = hashlib.sha256(claim_token.encode("utf-8")).hexdigest()

        qr_payload = {
            "v": 1,
            "id": dev_id,
            "batch": batch_id,
            "token": claim_token
        }

        devices.append({
            "device_id": dev_id,
            "claim_token": claim_token,
            "claim_token_hash": token_hash,
            "qr_payload_json": json.dumps(qr_payload, separators=(',', ':'))
        })

        print(f"[{i}] Device: {dev_id}")
        print(f"    Secret Token: {claim_token}")
        print(f"    SHA-256 Hash: {token_hash}")
        print(f"    QR Content:   {json.dumps(qr_payload)}")
        print("-" * 60)

    # Save SQL Seed
    sql_lines = ["-- Pre-provisioned device registry seeds\n"]
    for d in devices:
        sql_lines.append(
            f"INSERT OR IGNORE INTO devices (device_id, hardware_version, firmware_version, claim_status, claim_token_hash, status) "
            f"VALUES ('{d['device_id']}', 'ESP32-V1.2', '1.0.4', 'UNCLAIMED', '{d['claim_token_hash']}', 'AWAITING_SETUP');\n"
        )

    out_file = "provisioned_devices_seed.sql"
    with open(out_file, "w", encoding="utf-8") as f:
        f.writelines(sql_lines)
    print(f"\n[OK] Generated SQL provisioning seed saved to: {out_file}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="PondGuard AI QR Generator")
    parser.add_argument("--batch", default="THESIS-2026-A", help="Batch identifier")
    parser.add_argument("--count", type=int, default=3, help="Number of devices to provision")
    args = parser.parse_args()
    generate_device_manifest(args.batch, args.count)
