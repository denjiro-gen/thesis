import serial
import requests
import json
import time
import os

# Auto-detect whether using USB cable (/dev/ttyUSB0) or GPIO pins (/dev/serial0)
SERIAL_PORT = '/dev/ttyUSB0' if os.path.exists('/dev/ttyUSB0') else '/dev/serial0'
BAUD_RATE = 115200
API_URL = 'http://localhost:8000/api/readings'
DEVICE_KEY = 'pg-secret-esp32-edge-key-2026'

print(f"[UART BRIDGE] Listening on {SERIAL_PORT} @ {BAUD_RATE} baud...")

while True:
    try:
        ser = serial.Serial(SERIAL_PORT, BAUD_RATE, timeout=2)
        time.sleep(1)
        while True:
            line = ser.readline().decode('utf-8', errors='ignore').strip()
            if line.startswith('{') and line.endswith('}'):
                try:
                    data = json.loads(line)
                    headers = {
                        'Content-Type': 'application/json',
                        'X-Device-Key': DEVICE_KEY
                    }
                    res = requests.post(API_URL, json=data, headers=headers, timeout=5)
                    print(f"[UART BRIDGE] Ingested: DO={data.get('do_mg_l')} pH={data.get('ph')} -> Status {res.status_code}")
                except Exception as e:
                    print(f"[UART BRIDGE] Error parsing/posting JSON: {e}")
    except Exception as e:
        print(f"[UART BRIDGE] Waiting for serial connection: {e}")
        time.sleep(3)
