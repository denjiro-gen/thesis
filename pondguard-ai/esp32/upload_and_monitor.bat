@echo off
title PondGuard AI — ESP32 Upload and Monitor
echo ============================================================
echo PondGuard AI — ESP32 Firmware Upload and Serial Monitor
echo ============================================================
cd /d "%~dp0"

set PIO_BIN="%USERPROFILE%\.platformio\penv\Scripts\pio.exe"

if not exist %PIO_BIN% (
    echo [ERROR] PlatformIO was not found at %PIO_BIN%
    pause
    exit /b 1
)

echo.
echo [1/2] Compiling and Uploading firmware to ESP32...
echo (If upload gets stuck on "Connecting...", press and hold the BOOT button on your ESP32)
echo.
%PIO_BIN% run -t upload

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERROR] Upload failed. Please check:
    echo  1. USB cable is firmly connected.
    echo  2. Close any other app using the COM port.
    echo  3. Hold down the BOOT button when "Connecting....." appears.
    echo.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo ============================================================
echo [2/2] Upload successful! Starting Serial Monitor (115200 baud)...
echo Press Ctrl + ] or Ctrl + C to exit monitor.
echo ============================================================
echo.
%PIO_BIN% device monitor -b 115200
pause
