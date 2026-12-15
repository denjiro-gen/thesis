from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
import datetime
from app.database import get_db
from app.auth import get_optional_user

router = APIRouter(prefix="/api/alerts", tags=["alerts"])

@router.get("")
def list_alerts(pond_id: str = None, status: str = None, user: Optional[dict] = Depends(get_optional_user)):
    with get_db() as conn:
        cursor = conn.cursor()
        query = "SELECT * FROM alerts WHERE 1=1"
        params = []

        if user:
            cursor.execute("SELECT pond_id FROM ponds WHERE user_id = ?;", (user["sub"],))
            user_pond_ids = [p["pond_id"] for p in cursor.fetchall()]
            if not user_pond_ids and not pond_id:
                return {"status": "success", "count": 0, "data": []}
            if user_pond_ids and not pond_id:
                placeholders = ",".join("?" for _ in user_pond_ids)
                query += f" AND pond_id IN ({placeholders})"
                params.extend(user_pond_ids)

        if pond_id:
            query += " AND pond_id = ?"
            params.append(pond_id)
        if status and status.upper() != "ALL":
            query += " AND status = ?"
            params.append(status.upper())

        query += " ORDER BY created_at DESC LIMIT 100;"
        cursor.execute(query, params)
        rows = cursor.fetchall()

        # Attach pond names
        for row in rows:
            cursor.execute("SELECT name FROM ponds WHERE pond_id = ?;", (row["pond_id"],))
            p = cursor.fetchone()
            row["pond_name"] = p["name"] if p else "General Pond Node"

        return {"status": "success", "count": len(rows), "data": rows}

@router.post("/{alert_id}/acknowledge")
def acknowledge_alert(alert_id: str):
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM alerts WHERE id = ?;", (alert_id,))
        alert = cursor.fetchone()
        if not alert:
            raise HTTPException(status_code=404, detail="Alert not found")

        cursor.execute("""
            UPDATE alerts 
            SET status = 'ACKNOWLEDGED', acknowledged_at = ?
            WHERE id = ?;
        """, (now_iso, alert_id))

        return {
            "status": "success",
            "message": "Alert acknowledged and logged.",
            "alert_id": alert_id,
            "acknowledged_at": now_iso
        }
