"""Database layer using SQLite by default with optional Supabase REST mirroring."""

from contextlib import contextmanager
from datetime import datetime, timezone
import sqlite3
from typing import Any, Dict, Iterator, List, Optional
import httpx

from .config import get_settings


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def get_connection() -> sqlite3.Connection:
    settings = get_settings()
    conn = sqlite3.connect(settings.DATABASE_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create all tables and indexes if they do not exist."""
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK (role IN ('administrator', 'faculty', 'student')) DEFAULT 'student',
                department TEXT NOT NULL DEFAULT 'Environmental Engineering',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS system_settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                campus_name TEXT NOT NULL DEFAULT 'GreenTech Campus — Science Block',
                roof_area_sqm REAL NOT NULL DEFAULT 320.0,
                roof_material TEXT NOT NULL DEFAULT 'metal_sheet',
                runoff_coefficient REAL NOT NULL DEFAULT 0.90,
                tank_capacity_liters REAL NOT NULL DEFAULT 10000.0,
                tank_height_cm REAL NOT NULL DEFAULT 250.0,
                water_tariff_per_1000l REAL NOT NULL DEFAULT 2.50,
                almost_full_threshold_pct REAL NOT NULL DEFAULT 85.0,
                low_level_threshold_pct REAL NOT NULL DEFAULT 20.0,
                overflow_threshold_pct REAL NOT NULL DEFAULT 96.0,
                sensor_timeout_seconds INTEGER NOT NULL DEFAULT 45,
                active_mode TEXT NOT NULL CHECK (active_mode IN ('simulation', 'live')) DEFAULT 'simulation',
                iot_api_key TEXT NOT NULL,
                maintenance_interval_days INTEGER NOT NULL DEFAULT 30,
                last_maintenance_date TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sensor_readings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                device_id TEXT NOT NULL,
                source_mode TEXT NOT NULL CHECK (source_mode IN ('simulation', 'live_iot')),
                tank_level_liters REAL NOT NULL,
                tank_capacity_pct REAL NOT NULL,
                ultrasonic_distance_cm REAL,
                flow_rate_lpm REAL NOT NULL DEFAULT 0.0,
                rainfall_mm REAL NOT NULL DEFAULT 0.0,
                rain_detected INTEGER NOT NULL DEFAULT 0,
                consumption_lpm REAL NOT NULL DEFAULT 0.0,
                temperature_c REAL,
                recorded_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_sensor_mode_time
                ON sensor_readings (source_mode, recorded_at DESC);

            CREATE TABLE IF NOT EXISTS daily_water_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                record_date TEXT UNIQUE NOT NULL,
                rainfall_mm REAL NOT NULL DEFAULT 0.0,
                harvested_liters REAL NOT NULL DEFAULT 0.0,
                consumed_liters REAL NOT NULL DEFAULT 0.0,
                overflow_liters REAL NOT NULL DEFAULT 0.0,
                avg_tank_level_liters REAL NOT NULL DEFAULT 0.0,
                water_saved_liters REAL NOT NULL DEFAULT 0.0,
                data_source TEXT NOT NULL DEFAULT 'historical_campus',
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_daily_record_date
                ON daily_water_records (record_date DESC);

            CREATE TABLE IF NOT EXISTS alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                alert_type TEXT NOT NULL,
                severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                source_mode TEXT NOT NULL DEFAULT 'system',
                status TEXT NOT NULL CHECK (status IN ('active', 'acknowledged', 'resolved')) DEFAULT 'active',
                created_at TEXT NOT NULL,
                resolved_at TEXT
            );

            CREATE INDEX IF NOT EXISTS idx_alerts_status_created
                ON alerts (status, created_at DESC);
            """
        )


def mirror_to_supabase(table: str, payload: Dict[str, Any]) -> None:
    """Best-effort async-safe mirror to Supabase REST API if configured."""
    settings = get_settings()
    if not settings.supabase_enabled:
        return
    url = f"{settings.SUPABASE_URL.rstrip('/')}/rest/v1/{table}"
    headers = {
        "apikey": settings.SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
    }
    try:
        with httpx.Client(timeout=3.0) as client:
            client.post(url, json=payload, headers=headers)
    except Exception:
        # Never break local operation if Supabase is unreachable
        pass


def row_to_dict(row: Optional[sqlite3.Row]) -> Optional[Dict[str, Any]]:
    if row is None:
        return None
    return dict(row)


def rows_to_list(rows: List[sqlite3.Row]) -> List[Dict[str, Any]]:
    return [dict(r) for r in rows]
