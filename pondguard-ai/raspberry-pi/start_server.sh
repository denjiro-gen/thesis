#!/usr/bin/env bash
# ============================================================
# PondGuard AI — Linux / Raspberry Pi Server Launcher
# ============================================================
cd "$(dirname "$0")"
echo "============================================================"
echo "Starting PondGuard AI Edge Server on port 8000..."
echo "============================================================"
exec python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000
