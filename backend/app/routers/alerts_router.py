"""Smart alert viewing, acknowledgement, resolution, and rule re-evaluation routes."""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query

from ..auth import get_current_user, require_roles
from ..database import db_session, rows_to_list, utc_now_iso
from ..services.alert_service import evaluate_system_alerts
from ..services.sensor_service import get_live_monitoring_status, get_system_settings_row


router = APIRouter(prefix="/api/alerts", tags=["Smart Alerts"])


@router.get("")
def list_alerts(
    status: Optional[str] = Query(default=None),
    severity: Optional[str] = Query(default=None),
    _user=Depends(get_current_user),
):
    query = "SELECT * FROM alerts WHERE 1=1"
    params = []
    if status in ("active", "acknowledged", "resolved"):
        query += " AND status = ?"
        params.append(status)
    if severity in ("info", "warning", "critical"):
        query += " AND severity = ?"
        params.append(severity)
    query += " ORDER BY created_at DESC LIMIT 150"

    with db_session() as conn:
        rows = rows_to_list(conn.execute(query, params).fetchall())
    return {"alerts": rows}


@router.post("/evaluate")
def trigger_alert_evaluation(_user=Depends(get_current_user)):
    settings_row = get_system_settings_row()
    live_status = get_live_monitoring_status(limit=5)
    alerts = evaluate_system_alerts(
        live_status["latest_reading"],
        settings_row,
        live_status["hardware_connected"],
        live_status["seconds_since_last_hardware_update"],
    )
    return {"alerts": alerts}


@router.patch("/{alert_id}/acknowledge")
def acknowledge_alert(alert_id: int, _user=Depends(get_current_user)):
    with db_session() as conn:
        row = conn.execute("SELECT * FROM alerts WHERE id = ?", (alert_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Alert not found.")
        conn.execute(
            "UPDATE alerts SET status = 'acknowledged' WHERE id = ? AND status = 'active'",
            (alert_id,),
        )
        updated = dict(conn.execute("SELECT * FROM alerts WHERE id = ?", (alert_id,)).fetchone())
    return updated


@router.patch("/{alert_id}/resolve")
def resolve_alert(
    alert_id: int,
    _user=Depends(require_roles("administrator", "faculty")),
):
    with db_session() as conn:
        row = conn.execute("SELECT * FROM alerts WHERE id = ?", (alert_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Alert not found.")
        conn.execute(
            "UPDATE alerts SET status = 'resolved', resolved_at = ? WHERE id = ?",
            (utc_now_iso(), alert_id),
        )
        updated = dict(conn.execute("SELECT * FROM alerts WHERE id = ?", (alert_id,)).fetchone())
    return updated
