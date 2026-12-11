"""Seed realistic campus rainwater data, demo accounts, and default settings."""

from datetime import date, datetime, timedelta, timezone
import math
import random

from .auth import hash_password
from .config import get_settings
from .database import db_session, utc_now_iso


def seed_initial_data() -> None:
    """Populate system settings, demo accounts, 60-day history, and initial simulated telemetry."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    today = date.today()

    with db_session() as conn:
        # 1. Default System Settings
        existing_settings = conn.execute("SELECT id FROM system_settings WHERE id = 1").fetchone()
        if not existing_settings:
            conn.execute(
                """
                INSERT INTO system_settings (
                    id, campus_name, roof_area_sqm, roof_material, runoff_coefficient,
                    tank_capacity_liters, tank_height_cm, water_tariff_per_1000l,
                    almost_full_threshold_pct, low_level_threshold_pct, overflow_threshold_pct,
                    sensor_timeout_seconds, active_mode, iot_api_key,
                    maintenance_interval_days, last_maintenance_date, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    1,
                    "GreenTech Campus — Science & Engineering Block",
                    320.0,
                    "metal_sheet",
                    0.90,
                    10000.0,
                    250.0,
                    2.50,
                    85.0,
                    20.0,
                    96.0,
                    settings.SENSOR_OFFLINE_TIMEOUT_SECONDS,
                    "simulation",
                    settings.IOT_API_KEY,
                    30,
                    (today - timedelta(days=18)).isoformat(),
                    utc_now_iso(),
                ),
            )

        # 2. Demo Users (Administrator, Faculty, Student)
        user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if user_count == 0:
            demo_users = [
                (
                    "Dr. Aarav Sharma",
                    "admin@raindrop.edu",
                    hash_password("Admin@123"),
                    "administrator",
                    "Campus Facilities & Sustainability",
                ),
                (
                    "Prof. Meera Nair",
                    "faculty@raindrop.edu",
                    hash_password("Faculty@123"),
                    "faculty",
                    "Civil & Environmental Engineering",
                ),
                (
                    "Bharath Kumar",
                    "student@raindrop.edu",
                    hash_password("Student@123"),
                    "student",
                    "B.Tech IoT & Sustainability Lab",
                ),
            ]
            for full_name, email, pw_hash, role, dept in demo_users:
                conn.execute(
                    """
                    INSERT INTO users (full_name, email, password_hash, role, department, is_active, created_at)
                    VALUES (?, ?, ?, ?, ?, 1, ?)
                    """,
                    (full_name, email, pw_hash, role, dept, utc_now_iso()),
                )

        # 3. 60-day realistic campus historical dataset (for charts, reports, and AI training)
        history_count = conn.execute("SELECT COUNT(*) FROM daily_water_records").fetchone()[0]
        if history_count == 0:
            rng = random.Random(42)
            roof_area = 320.0
            runoff = 0.90
            tank_cap = 10000.0
            tank_level = 5400.0

            for days_ago in range(59, -1, -1):
                rec_date = today - timedelta(days=days_ago)
                # Seasonal wave + stochastic rain events
                seasonal = 7.5 + 6.0 * math.sin((60 - days_ago) / 9.5)
                rain_chance = 0.55 if seasonal > 6.5 else 0.35
                if rng.random() < rain_chance:
                    rainfall_mm = round(max(1.2, rng.gauss(seasonal * 1.4, 5.2)), 1)
                else:
                    rainfall_mm = 0.0

                # Occasional monsoon spike
                if days_ago in (14, 29, 44):
                    rainfall_mm = round(rng.uniform(28.0, 44.0), 1)

                potential_harvest = roof_area * rainfall_mm * runoff
                # Campus daily consumption (school weekdays higher than weekends)
                weekday_factor = 1.0 if rec_date.weekday() < 5 else 0.55
                consumed = round(rng.uniform(750.0, 1350.0) * weekday_factor, 1)
                # Inject one realistic unusual consumption day for anomaly detection demo
                if days_ago == 4:
                    consumed = 2950.0

                available_space = max(0.0, tank_cap - tank_level)
                captured = min(potential_harvest, available_space + consumed * 0.4)
                overflow = max(0.0, potential_harvest - captured)

                tank_level = max(650.0, min(tank_cap, tank_level + captured - consumed))
                water_saved = min(captured, consumed + 400.0) if captured > 0 else min(tank_level * 0.15, consumed)

                notes = "Monsoon storm capture" if rainfall_mm >= 25 else (
                    "High campus demand event" if days_ago == 4 else "Routine campus RWH cycle"
                )

                conn.execute(
                    """
                    INSERT INTO daily_water_records (
                        record_date, rainfall_mm, harvested_liters, consumed_liters,
                        overflow_liters, avg_tank_level_liters, water_saved_liters,
                        data_source, notes, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'historical_campus', ?, ?)
                    """,
                    (
                        rec_date.isoformat(),
                        rainfall_mm,
                        round(captured, 1),
                        consumed,
                        round(overflow, 1),
                        round(tank_level, 1),
                        round(water_saved, 1),
                        notes,
                        utc_now_iso(),
                    ),
                )

        # 4. Initial Simulation Mode readings (strictly tagged source_mode='simulation')
        sim_count = conn.execute(
            "SELECT COUNT(*) FROM sensor_readings WHERE source_mode = 'simulation'"
        ).fetchone()[0]
        if sim_count == 0:
            rng = random.Random(108)
            base_level = 6450.0
            for idx in range(12):
                ts = (now - timedelta(minutes=(11 - idx) * 5)).replace(microsecond=0).isoformat()
                rain_mm = round(max(0.0, 4.2 + math.sin(idx * 0.6) * 2.5 + rng.uniform(-0.8, 0.8)), 2)
                flow_lpm = round(max(0.0, rain_mm * 3.8), 2)
                cons_lpm = round(rng.uniform(2.5, 5.2), 2)
                base_level = max(500.0, min(10000.0, base_level + (flow_lpm - cons_lpm) * 5.0))
                pct = round((base_level / 10000.0) * 100.0, 1)
                dist_cm = round(max(5.0, 250.0 * (1.0 - pct / 100.0)), 1)
                conn.execute(
                    """
                    INSERT INTO sensor_readings (
                        device_id, source_mode, tank_level_liters, tank_capacity_pct,
                        ultrasonic_distance_cm, flow_rate_lpm, rainfall_mm, rain_detected,
                        consumption_lpm, temperature_c, recorded_at
                    ) VALUES (?, 'simulation', ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        "SIM-ESP32-CLASSROOM-01",
                        round(base_level, 1),
                        pct,
                        dist_cm,
                        flow_lpm,
                        rain_mm,
                        1 if rain_mm > 0.2 else 0,
                        cons_lpm,
                        round(24.5 + rng.uniform(-0.8, 0.8), 1),
                        ts,
                    ),
                )

        # 5. Initial Smart Alerts
        alert_count = conn.execute("SELECT COUNT(*) FROM alerts").fetchone()[0]
        if alert_count == 0:
            initial_alerts = [
                (
                    "unusual_consumption",
                    "warning",
                    "Unusual Water Consumption Detected",
                    "Consumption reached 2,950 L (2.6x campus baseline) 4 days ago. Inspect Science Block restroom valves.",
                    "system",
                    "active",
                ),
                (
                    "maintenance_reminder",
                    "info",
                    "First-Flush & Bio-Sand Filter Check Due",
                    "Routine filter media inspection is scheduled every 30 days. Last service was 18 days ago.",
                    "system",
                    "active",
                ),
            ]
            for a_type, sev, title, msg, src, st in initial_alerts:
                conn.execute(
                    """
                    INSERT INTO alerts (alert_type, severity, title, message, source_mode, status, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (a_type, sev, title, msg, src, st, utc_now_iso()),
                )
