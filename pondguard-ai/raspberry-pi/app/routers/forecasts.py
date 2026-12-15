from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from app.database import get_db
from app.ml_service import ml_service

router = APIRouter(prefix="/api/forecasts", tags=["forecasts"])

@router.get("")
def get_forecasts(
    pond_id: Optional[str] = Query(None, description="Target Pond UUID (optional if device_id provided)"),
    device_id: Optional[str] = Query(None, description="Target Device ID (e.g. PG-DEV-8F2A109B)"),
    horizon_hours: int = Query(24, description="Horizon: 24 or 48 hours"),
    force: bool = Query(False, description="Force manual re-generation bypassing 24-hour cache")
):
    if horizon_hours not in [24, 48]:
        raise HTTPException(status_code=400, detail="Forecast horizon must be either 24 or 48 hours.")

    with get_db() as conn:
        cursor = conn.cursor()
        pond = None
        resolved_device_id = device_id

        # 1. If pond_id provided, look up by pond_id (or device_id alias)
        if pond_id:
            cursor.execute("SELECT * FROM ponds WHERE pond_id = ?;", (pond_id,))
            pond = cursor.fetchone()
            if not pond:
                cursor.execute("SELECT * FROM ponds WHERE device_id = ? ORDER BY updated_at DESC, created_at DESC LIMIT 1;", (pond_id,))
                pond = cursor.fetchone()
            if not pond:
                raise HTTPException(status_code=404, detail=f"Pond '{pond_id}' not found.")

        # 2. If device_id provided directly, find paired pond
        elif device_id:
            cursor.execute("SELECT * FROM ponds WHERE device_id = ? ORDER BY updated_at DESC, created_at DESC LIMIT 1;", (device_id,))
            pond = cursor.fetchone()
            if not pond:
                raise HTTPException(status_code=404, detail=f"No active pond assigned to device '{device_id}'.")

        # 3. If neither provided, look up the default/latest pond
        else:
            cursor.execute("SELECT * FROM ponds ORDER BY updated_at DESC, created_at DESC LIMIT 1;")
            pond = cursor.fetchone()
            if not pond:
                raise HTTPException(status_code=404, detail="No ponds found. Please register a pond first.")

        target_pond_id = pond["pond_id"]
        resolved_device_id = pond.get("device_id") or resolved_device_id

        forecast_result = ml_service.get_or_create_24h_forecast(
            conn=conn,
            pond_id=target_pond_id,
            horizon_hours=horizon_hours,
            force=force
        )
        if resolved_device_id:
            forecast_result["device_id"] = resolved_device_id
        return {"status": "success", "data": forecast_result}
