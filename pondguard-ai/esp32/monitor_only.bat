@echo off
title PondGuard AI — ESP32 Serial Monitor
echo ============================================================
echo PondGuard AI — ESP32 Live Serial Monitor (115200 baud)
echo Press Ctrl + ] or Ctrl + C to exit monitor.
echo ============================================================
cd /d "%~dp0"

set PIO_BIN="%USERPROFILE%\.platformio\penv\Scripts\pio.exe"

if not exist %PIO_BIN% (
    echo [ERROR] PlatformIO was not found at %PIO_BIN%
    pause
    exit /b 1
)

%PIO_BIN% device monitor -b 115200
pause
