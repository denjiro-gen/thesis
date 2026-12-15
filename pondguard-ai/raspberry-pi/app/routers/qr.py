"""
PondGuard AI — QR Code Provisioning Endpoint
Generates a QR code containing Wi-Fi credentials and device connection info.
Farmers scan this to connect their phone directly to the Raspberry Pi hotspot.

Endpoints:
  GET /api/qr/data     — raw JSON payload (for debugging)
  GET /api/qr/image    — QR code as PNG image (for printing/display)
  GET /api/qr/base64   — QR code as base64 PNG string (for mobile rendering)
"""

import os
import io
import json
import base64
from fastapi import APIRouter
from fastapi.responses import Response, JSONResponse

router = APIRouter(prefix="/api/qr", tags=["qr"])

# ── AP Configuration (matches setup_ap.sh and .env) ─────────────────────────
AP_SSID     = os.environ.get("AP_SSID",     "PondGuard-AP")
AP_PASS     = os.environ.get("AP_PASS",     "pondguard2026")
AP_IP       = os.environ.get("AP_IP",       "192.168.4.1")
AP_PORT     = int(os.environ.get("PORT",    "8000"))
DEVICE_ID   = os.environ.get("DEVICE_ID",  "pondguard-node-001")
DEVICE_NAME = os.environ.get("DEVICE_NAME", "PondGuard Monitor")


def _make_qr_payload() -> dict:
    """Build the JSON payload encoded in the QR code."""
    return {
        "ssid":        AP_SSID,
        "password":    AP_PASS,
        "ip":          AP_IP,
        "port":        AP_PORT,
        "device_id":   DEVICE_ID,
        "device_name": DEVICE_NAME,
        "api_base":    f"http://{AP_IP}:{AP_PORT}",
    }


@router.get("/data")
def get_qr_data():
    """Return the raw connection payload (for debugging or manual entry)."""
    return JSONResponse(_make_qr_payload())


@router.get("/image")
def get_qr_image():
    """
    Return the QR code as a PNG image.
    Requires: pip install qrcode[pil]
    Open in a browser connected to the Pi hotspot:
      http://192.168.4.1:8000/api/qr/image
    """
    try:
        import qrcode
        payload = json.dumps(_make_qr_payload())
        img = qrcode.make(payload)
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        buf.seek(0)
        return Response(content=buf.read(), media_type="image/png",
                        headers={"Content-Disposition": "inline; filename=pondguard_qr.png"})
    except ImportError:
        return JSONResponse(
            {"error": "qrcode library not installed. Run: pip install qrcode[pil]"},
            status_code=500
        )


@router.get("/base64")
def get_qr_base64():
    """
    Return QR code as a base64 PNG for embedding in the mobile app or web pages.
    """
    try:
        import qrcode
        payload = json.dumps(_make_qr_payload())
        img = qrcode.make(payload)
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
        return {"image_b64": b64, "payload": _make_qr_payload()}
    except ImportError:
        return JSONResponse(
            {"error": "qrcode library not installed. Run: pip install qrcode[pil]"},
            status_code=500
        )
