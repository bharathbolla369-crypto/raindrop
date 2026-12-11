"""Smart alert rule engine with deduplication, auto-resolution, and severity classification."""

from datetime import date, datetime, timezone
from statistics import mean, stdev
from typing import Any, Dict, List, Optional

from ..database import db_session, mirror_to_supabase, rows_to_list, utc_now_iso


def _upsert_alert(
    alert_type: str,
    severity: str,
    title: str,
    message: str,
    source_mode: str,
) -> None:
    """Create an active alert if an identical active alert does not already exist."""
    with db_session() as conn:
        existing = conn.execute(
            """
            SELECT id FROM alerts
            WHERE alert_type = ? AND source_mode = ? AND status IN ('active', 'acknowledged')
            LIMIT 1
            """,
            (alert_type, source_mode),
        ).fetchone()
        if existing:
            conn.execute(
                "UPDATE alerts SET severity = ?, title = ?, message = ? WHERE id = ?",
                (severity, title, message, existing["id"]),
            )
            return

        now_iso = utc_now_iso()
        conn.execute(
            """
            INSERT INTO alerts (alert_type, severity, title, message, source_mode, status, created_at)
            VALUES (?, ?, ?, ?, ?, 'active', ?)
            """,
            (alert_type, severity, title, message, source_mode, now_iso),
        )
    mirror_to_supabase(
        "alerts",
        {
            "alert_type": alert_type,
            "severity": severity,
            "title": title,
            "message": message,
            "source_mode": source_mode,
            "status": "active",
            "created_at": now_iso,
        },
    )


def _auto_resolve(alert_type: str, source_mode: str) -> None:
    with db_session() as conn:
        conn.execute(
            """
            UPDATE alerts
            SET status = 'resolved', resolved_at = ?
            WHERE alert_type = ? AND source_mode = ? AND status IN ('active', 'acknowledged')
            """,
            (utc_now_iso(), alert_type, source_mode),
        )


def evaluate_system_alerts(
    latest_reading: Optional[Dict[str, Any]],
    settings_row: Dict[str, Any],
    hardware_connected: bool,
    seconds_since_hw: Optional[int],
) -> List[Dict[str, Any]]:
    """Run all smart alert checks against current telemetry and historical baselines."""
    active_mode = settings_row["active_mode"]
    mode_tag = "live_iot" if active_mode == "live" else "simulation"

    # 1. Sensor disconnection check (only applies when Live IoT mode is active)
    if active_mode == "live":
        if not hardware_connected:
            timeout_s = settings_row["sensor_timeout_seconds"]
            detail = (
                f"No ESP32 heartbeat received in the last {seconds_since_hw}s (limit: {timeout_s}s)."
                if seconds_since_hw is not None
                else "No physical ESP32 sensor readings have been received yet in Live IoT Mode."
            )
            _upsert_alert(
                "sensor_disconnected",
                "critical",
                "ESP32 Sensor Connection Lost",
                f"{detail} Verify Wi-Fi, power supply, and X-IoT-API-Key on the microcontroller.",
                "live_iot",
            )
        else:
            _auto_resolve("sensor_disconnected", "live_iot")
    else:
        _auto_resolve("sensor_disconnected", "live_iot")

    # 2. Tank level & overflow checks on latest reading
    if latest_reading is not None:
        pct = float(latest_reading["tank_capacity_pct"])
        liters = float(latest_reading["tank_level_liters"])
        cap = float(settings_row["tank_capacity_liters"])
        overflow_thr = float(settings_row["overflow_threshold_pct"])
        almost_full_thr = float(settings_row["almost_full_threshold_pct"])
        low_thr = float(settings_row["low_level_threshold_pct"])

        if pct >= overflow_thr:
            _upsert_alert(
                "possible_overflow",
                "critical",
                "Possible Tank Overflow Imminent",
                f"Tank is at {pct:.1f}% ({liters:,.0f} / {cap:,.0f} L). Activate overflow bypass valve or secondary storage.",
                mode_tag,
            )
            _auto_resolve("tank_almost_full", mode_tag)
        elif pct >= almost_full_thr:
            _auto_resolve("possible_overflow", mode_tag)
            _upsert_alert(
                "tank_almost_full",
                "warning",
                "Storage Tank Almost Full",
                f"Tank reached {pct:.1f}% capacity ({liters:,.0f} L). Prepare overflow diversion or schedule irrigation usage.",
                mode_tag,
            )
        else:
            _auto_resolve("possible_overflow", mode_tag)
            _auto_resolve("tank_almost_full", mode_tag)

        if pct <= low_thr:
            sev = "critical" if pct <= 10.0 else "warning"
            _upsert_alert(
                "tank_low",
                sev,
                "Tank Water Level Low",
                f"Storage dropped to {pct:.1f}% ({liters:,.0f} L). Switch non-potable campus lines to backup supply.",
                mode_tag,
            )
        else:
            _auto_resolve("tank_low", mode_tag)

        # Instantaneous unusual consumption check
        if float(latest_reading.get("consumption_lpm", 0.0)) >= 18.0:
            _upsert_alert(
                "unusual_consumption",
                "warning",
                "Unusual High Outflow Rate",
                f"Live outflow is {latest_reading['consumption_lpm']:.1f} L/min, exceeding normal campus fixture draw. Check for pipe leaks.",
                mode_tag,
            )

    # 3. Historical daily consumption anomaly check
    with db_session() as conn:
        rows = rows_to_list(
            conn.execute(
                "SELECT record_date, consumed_liters FROM daily_water_records ORDER BY record_date DESC LIMIT 30"
            ).fetchall()
        )
    if len(rows) >= 7:
        vals = [float(r["consumed_liters"]) for r in rows]
        latest_day = rows[0]
        baseline = vals[1:]
        avg_val = mean(baseline)
        sd_val = stdev(baseline) if len(baseline) > 1 else 0.0
        if sd_val > 0 and latest_day["consumed_liters"] > avg_val + 2.2 * sd_val:
            _upsert_alert(
                "unusual_consumption",
                "warning",
                "Unusual Daily Water Consumption",
                f"Consumption on {latest_day['record_date']} was {latest_day['consumed_liters']:,.0f} L vs {avg_val:,.0f} L average.",
                "system",
            )

    # 4. Maintenance reminder check
    try:
        last_maint = date.fromisoformat(settings_row["last_maintenance_date"])
        days_elapsed = (date.today() - last_maint).days
        interval = int(settings_row["maintenance_interval_days"])
        if days_elapsed >= interval:
            _upsert_alert(
                "maintenance_reminder",
                "warning",
                "Scheduled RWH System Maintenance Overdue",
                f"Last filter & gutter inspection was {days_elapsed} days ago (interval: {interval} days).",
                "system",
            )
        elif days_elapsed >= max(1, interval - 5):
            _upsert_alert(
                "maintenance_reminder",
                "info",
                "Upcoming Filter & First-Flush Maintenance",
                f"Routine maintenance is due in {interval - days_elapsed} day(s).",
                "system",
            )
        else:
            _auto_resolve("maintenance_reminder", "system")
    except Exception:
        pass

    with db_session() as conn:
        active_alerts = rows_to_list(
            conn.execute("SELECT * FROM alerts ORDER BY created_at DESC LIMIT 100").fetchall()
        )
    return active_alerts
