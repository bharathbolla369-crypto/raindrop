"""Sensor ingestion, Simulation Mode physics engine, and Live IoT connection tracking."""

from datetime import datetime, timezone
import math
import random
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status

from ..database import db_session, mirror_to_supabase, row_to_dict, rows_to_list, utc_now_iso
from ..models import SensorIngestPayload, SimulateStepRequest
from .alert_service import evaluate_system_alerts


def get_system_settings_row() -> Dict[str, Any]:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM system_settings WHERE id = 1").fetchone()
        if not row:
            raise HTTPException(status_code=500, detail="System settings not initialized.")
        return dict(row)


def _format_reading(row: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "device_id": row["device_id"],
        "source_mode": row["source_mode"],
        "is_simulated": row["source_mode"] == "simulation",
        "tank_level_liters": round(float(row["tank_level_liters"]), 2),
        "tank_capacity_pct": round(float(row["tank_capacity_pct"]), 1),
        "ultrasonic_distance_cm": (
            round(float(row["ultrasonic_distance_cm"]), 1)
            if row["ultrasonic_distance_cm"] is not None
            else None
        ),
        "flow_rate_lpm": round(float(row["flow_rate_lpm"]), 2),
        "rainfall_mm": round(float(row["rainfall_mm"]), 2),
        "rain_detected": bool(row["rain_detected"]),
        "consumption_lpm": round(float(row["consumption_lpm"]), 2),
        "temperature_c": (
            round(float(row["temperature_c"]), 1)
            if row["temperature_c"] is not None
            else None
        ),
        "recorded_at": row["recorded_at"],
    }


def compute_hardware_connection_state(
    settings_row: Dict[str, Any],
) -> Tuple[bool, Optional[str], Optional[int]]:
    """
    Determine whether real ESP32 hardware is currently connected.
    NEVER returns True based on simulation readings.
    """
    with db_session() as conn:
        latest_hw = row_to_dict(
            conn.execute(
                """
                SELECT recorded_at FROM sensor_readings
                WHERE source_mode = 'live_iot'
                ORDER BY recorded_at DESC LIMIT 1
                """
            ).fetchone()
        )
    if not latest_hw:
        return False, None, None

    try:
        last_dt = datetime.fromisoformat(latest_hw["recorded_at"])
        if last_dt.tzinfo is None:
            last_dt = last_dt.replace(tzinfo=timezone.utc)
        elapsed = max(0, int((datetime.now(timezone.utc) - last_dt).total_seconds()))
        connected = elapsed <= int(settings_row["sensor_timeout_seconds"])
        return connected, latest_hw["recorded_at"], elapsed
    except Exception:
        return False, latest_hw["recorded_at"], None


def ingest_live_sensor_reading(payload: SensorIngestPayload, api_key: str) -> Dict[str, Any]:
    """Validate and store a physical ESP32 sensor reading (source_mode='live_iot')."""
    settings_row = get_system_settings_row()
    if api_key != settings_row["iot_api_key"]:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid IoT device API key.",
        )

    tank_cap = float(settings_row["tank_capacity_liters"])
    tank_height = float(settings_row["tank_height_cm"])

    if payload.tank_level_liters is not None:
        tank_liters = min(tank_cap, max(0.0, float(payload.tank_level_liters)))
        pct = (tank_liters / tank_cap) * 100.0
        dist_cm = payload.ultrasonic_distance_cm
        if dist_cm is None:
            dist_cm = round(max(0.0, tank_height * (1.0 - pct / 100.0)), 1)
    elif payload.ultrasonic_distance_cm is not None:
        if payload.ultrasonic_distance_cm > tank_height * 1.25:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Ultrasonic distance ({payload.ultrasonic_distance_cm} cm) exceeds tank height calibration ({tank_height} cm).",
            )
        water_height = max(0.0, min(tank_height, tank_height - payload.ultrasonic_distance_cm))
        pct = (water_height / tank_height) * 100.0
        tank_liters = (pct / 100.0) * tank_cap
        dist_cm = payload.ultrasonic_distance_cm
    else:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide either tank_level_liters or ultrasonic_distance_cm.",
        )

    pct = round(min(100.0, max(0.0, pct)), 1)
    tank_liters = round(tank_liters, 2)
    now_iso = utc_now_iso()

    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO sensor_readings (
                device_id, source_mode, tank_level_liters, tank_capacity_pct,
                ultrasonic_distance_cm, flow_rate_lpm, rainfall_mm, rain_detected,
                consumption_lpm, temperature_c, recorded_at
            ) VALUES (?, 'live_iot', ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.device_id.strip(),
                tank_liters,
                pct,
                dist_cm,
                payload.flow_rate_lpm,
                payload.rainfall_mm,
                1 if payload.rain_detected else 0,
                payload.consumption_lpm,
                payload.temperature_c,
                now_iso,
            ),
        )
        new_id = cur.lastrowid
        row = dict(conn.execute("SELECT * FROM sensor_readings WHERE id = ?", (new_id,)).fetchone())

    mirror_to_supabase(
        "sensor_readings",
        {
            "device_id": payload.device_id.strip(),
            "source_mode": "live_iot",
            "tank_level_liters": tank_liters,
            "tank_capacity_pct": pct,
            "ultrasonic_distance_cm": dist_cm,
            "flow_rate_lpm": payload.flow_rate_lpm,
            "rainfall_mm": payload.rainfall_mm,
            "rain_detected": payload.rain_detected,
            "consumption_lpm": payload.consumption_lpm,
            "temperature_c": payload.temperature_c,
            "recorded_at": now_iso,
        },
    )

    formatted = _format_reading(row)
    hw_connected, _, secs = compute_hardware_connection_state(settings_row)
    evaluate_system_alerts(formatted, settings_row, hw_connected, secs)
    return formatted


def step_simulation_reading(req: Optional[SimulateStepRequest] = None) -> Dict[str, Any]:
    """Generate a physically consistent simulated telemetry point (source_mode='simulation')."""
    settings_row = get_system_settings_row()
    tank_cap = float(settings_row["tank_capacity_liters"])
    tank_height = float(settings_row["tank_height_cm"])
    roof_area = float(settings_row["roof_area_sqm"])
    runoff = float(settings_row["runoff_coefficient"])

    with db_session() as conn:
        prev = row_to_dict(
            conn.execute(
                "SELECT * FROM sensor_readings WHERE source_mode = 'simulation' ORDER BY recorded_at DESC LIMIT 1"
            ).fetchone()
        )

    prev_liters = float(prev["tank_level_liters"]) if prev else tank_cap * 0.62

    if req is not None:
        rain_intensity = req.rainfall_intensity_mm_hr
        cons_lpm = req.consumption_lpm
    else:
        # Smooth organic variation around realistic campus rainfall
        t = datetime.now(timezone.utc).timestamp()
        rain_intensity = max(0.0, round(6.5 + 5.5 * math.sin(t / 45.0) + random.uniform(-1.5, 1.5), 2))
        cons_lpm = round(max(1.0, 4.2 + random.uniform(-1.2, 1.8)), 2)

    # Convert mm/hr over roof into L/min: (area * mm/hr * runoff) / 60
    inflow_lpm = round((roof_area * rain_intensity * runoff) / 60.0, 2)
    # Simulate 3-minute physical tank delta per step for visible classroom response
    delta_liters = (inflow_lpm - cons_lpm) * 3.0
    new_liters = round(min(tank_cap, max(0.0, prev_liters + delta_liters)), 2)
    pct = round((new_liters / tank_cap) * 100.0, 1)
    dist_cm = round(max(2.0, tank_height * (1.0 - pct / 100.0)), 1)
    rain_step_mm = round(rain_intensity / 20.0, 2)  # 3-min accumulation equivalent
    now_iso = utc_now_iso()

    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO sensor_readings (
                device_id, source_mode, tank_level_liters, tank_capacity_pct,
                ultrasonic_distance_cm, flow_rate_lpm, rainfall_mm, rain_detected,
                consumption_lpm, temperature_c, recorded_at
            ) VALUES (?, 'simulation', ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "SIM-ESP32-CLASSROOM-01",
                new_liters,
                pct,
                dist_cm,
                inflow_lpm,
                rain_step_mm,
                1 if rain_intensity > 0.3 else 0,
                cons_lpm,
                round(24.0 + random.uniform(-0.6, 0.9), 1),
                now_iso,
            ),
        )
        new_id = cur.lastrowid
        row = dict(conn.execute("SELECT * FROM sensor_readings WHERE id = ?", (new_id,)).fetchone())

    formatted = _format_reading(row)
    hw_connected, _, secs = compute_hardware_connection_state(settings_row)
    evaluate_system_alerts(formatted, settings_row, hw_connected, secs)
    return formatted


def get_live_monitoring_status(limit: int = 20) -> Dict[str, Any]:
    """Return telemetry strictly for the active mode (simulation vs live_iot)."""
    settings_row = get_system_settings_row()
    active_mode = settings_row["active_mode"]
    target_source = "live_iot" if active_mode == "live" else "simulation"

    hw_connected, last_hw_at, secs_since_hw = compute_hardware_connection_state(settings_row)

    with db_session() as conn:
        rows = rows_to_list(
            conn.execute(
                """
                SELECT * FROM sensor_readings
                WHERE source_mode = ?
                ORDER BY recorded_at DESC
                LIMIT ?
                """,
                (target_source, limit),
            ).fetchall()
        )

    readings = [_format_reading(r) for r in reversed(rows)]
    latest = readings[-1] if readings else None

    if active_mode == "simulation":
        conn_status = "simulation_active"
        note = "Simulation Mode active — generating synthetic campus telemetry for classroom/demo use."
    elif hw_connected:
        conn_status = "connected"
        note = f"Live ESP32 hardware connected (last packet {secs_since_hw}s ago)."
    else:
        conn_status = "disconnected"
        note = (
            "Live IoT Mode active, waiting for physical ESP32 sensor packets."
            if last_hw_at is None
            else f"Live IoT sensor disconnected — last hardware packet {secs_since_hw}s ago."
        )

    evaluate_system_alerts(latest, settings_row, hw_connected, secs_since_hw)

    return {
        "active_mode": active_mode,
        "hardware_connected": hw_connected,
        "connection_status": conn_status,
        "last_hardware_update": last_hw_at,
        "seconds_since_last_hardware_update": secs_since_hw,
        "latest_reading": latest,
        "recent_readings": readings,
        "tank_capacity_liters": float(settings_row["tank_capacity_liters"]),
        "status_note": note,
    }


def get_sensor_history(source_mode: Optional[str] = None, limit: int = 100) -> List[Dict[str, Any]]:
    with db_session() as conn:
        if source_mode in ("simulation", "live_iot"):
            rows = rows_to_list(
                conn.execute(
                    "SELECT * FROM sensor_readings WHERE source_mode = ? ORDER BY recorded_at DESC LIMIT ?",
                    (source_mode, limit),
                ).fetchall()
            )
        else:
            rows = rows_to_list(
                conn.execute(
                    "SELECT * FROM sensor_readings ORDER BY recorded_at DESC LIMIT ?",
                    (limit,),
                ).fetchall()
            )
    return [_format_reading(r) for r in rows]
