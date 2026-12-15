@echo off
title PondGuard AI — Edge Server
echo ============================================================
echo PondGuard AI — Offline-First Edge Server
echo Starting FastAPI with SQLite WAL on http://0.0.0.0:8000
echo ============================================================
cd /d "%~dp0"
py -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
pause
