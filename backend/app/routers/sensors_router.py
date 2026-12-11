"""Live monitoring, ESP32 ingestion, simulation stepping, and mode control."""

from typing import Optional
from fastapi import APIRouter, Depends, Header, Query

from ..auth import get_current_user, require_roles
from ..database import db_session, utc_now_iso
from ..models import ModeSwitchRequest, SensorIngestPayload, SimulateStepRequest
from ..services.sensor_service import (
    get_live_monitoring_status,
    get_sensor_history,
    ingest_live_sensor_reading,
    step_simulation_reading,
)


router = APIRouter(prefix="/api/sensors", tags=["Live Water Monitoring & IoT"])


@router.post("/ingest", status_code=201)
def ingest_from_esp32(
    payload: SensorIngestPayload,
    x_iot_api_key: str = Header(..., alias="X-IoT-API-Key"),
):
    """Endpoint called by ESP32 microcontroller (or MQTT bridge) with X-IoT-API-Key header."""
    reading = ingest_live_sensor_reading(payload, x_iot_api_key)
    return {"status": "accepted", "source_mode": "live_iot", "reading": reading}


@router.get("/live")
def get_live_monitoring(
    limit: int = Query(default=20, ge=5, le=100),
    _user=Depends(get_current_user),
):
    return get_live_monitoring_status(limit=limit)


@router.post("/simulate")
def trigger_simulation_step(
    payload: Optional[SimulateStepRequest] = None,
    _user=Depends(get_current_user),
):
    reading = step_simulation_reading(payload)
    return {"status": "simulated", "source_mode": "simulation", "reading": reading}


@router.post("/mode")
def switch_monitoring_mode(
    payload: ModeSwitchRequest,
    _user=Depends(require_roles("administrator", "faculty")),
):
    with db_session() as conn:
        conn.execute(
            "UPDATE system_settings SET active_mode = ?, updated_at = ? WHERE id = 1",
            (payload.mode, utc_now_iso()),
        )
    return get_live_monitoring_status(limit=20)


@router.get("/history")
def list_sensor_history(
    source_mode: Optional[str] = Query(default=None),
    limit: int = Query(default=60, ge=1, le=500),
    _user=Depends(get_current_user),
):
    return {"readings": get_sensor_history(source_mode=source_mode, limit=limit)}
