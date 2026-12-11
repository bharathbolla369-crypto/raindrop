"""Comprehensive integration tests for RainDrop FastAPI backend."""

import os
from pathlib import Path
import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path: Path):
    db_file = tmp_path / "test_raindrop.db"
    os.environ["DATABASE_PATH"] = str(db_file)
    os.environ["JWT_SECRET"] = "test-jwt-secret"
    os.environ["IOT_API_KEY"] = "test-iot-key-123"
    os.environ["SUPABASE_URL"] = ""
    os.environ["SUPABASE_SERVICE_KEY"] = ""

    from app.config import get_settings

    get_settings.cache_clear()

    from app.main import create_app

    app = create_app()
    with TestClient(app) as tc:
        yield tc


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_health_and_demo_auth_rbac(client: TestClient):
    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["status"] == "healthy"

    # Unauthenticated dashboard access blocked
    unauth = client.get("/api/dashboard/summary")
    assert unauth.status_code == 401

    # Register new student
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Student",
            "email": "newstudent@raindrop.edu",
            "password": "Password123",
            "role": "administrator",  # Must be downgraded to student on public signup
            "department": "CSE",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["role"] == "student"

    student_token = reg.json()["access_token"]
    # Student cannot access admin user list
    forbidden = client.get(
        "/api/auth/users", headers={"Authorization": f"Bearer {student_token}"}
    )
    assert forbidden.status_code == 403

    # Admin can access user list
    admin_token = _login(client, "admin@raindrop.edu", "Admin@123")
    users_res = client.get(
        "/api/auth/users", headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert users_res.status_code == 200
    assert len(users_res.json()) >= 4


def test_rainwater_calculator_formula(client: TestClient):
    res = client.post(
        "/api/calculator/compute",
        json={
            "roof_area_sqm": 200,
            "rainfall_mm": 50,
            "runoff_coefficient": 0.9,
            "tank_capacity_liters": 5000,
            "current_tank_liters": 1000,
            "water_tariff_per_1000l": 2.5,
        },
    )
    assert res.status_code == 200
    data = res.json()
    # 200 * 50 * 0.9 = 9000 L harvestable; 4000 L fits in tank -> 5000 L overflow
    assert data["harvestable_water_liters"] == 9000.0
    assert data["captured_in_tank_liters"] == 4000.0
    assert data["potential_overflow_liters"] == 5000.0
    assert data["tank_fill_percentage"] == 100.0
    assert data["is_overflowing"] is True


def test_simulation_vs_live_iot_isolation(client: TestClient):
    admin_token = _login(client, "admin@raindrop.edu", "Admin@123")
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Default is simulation mode: hardware_connected MUST be False
    sim_live = client.get("/api/sensors/live", headers=headers)
    assert sim_live.status_code == 200
    assert sim_live.json()["active_mode"] == "simulation"
    assert sim_live.json()["hardware_connected"] is False
    assert sim_live.json()["latest_reading"]["is_simulated"] is True

    # Switch to live mode without sending ESP32 data -> must show disconnected & no reading
    sw = client.post("/api/sensors/mode", json={"mode": "live"}, headers=headers)
    assert sw.status_code == 200
    assert sw.json()["active_mode"] == "live"
    assert sw.json()["hardware_connected"] is False
    assert sw.json()["connection_status"] == "disconnected"
    assert sw.json()["latest_reading"] is None

    # Wrong IoT key rejected
    bad_ingest = client.post(
        "/api/sensors/ingest",
        headers={"X-IoT-API-Key": "wrong-key"},
        json={"device_id": "ESP32-01", "ultrasonic_distance_cm": 50.0},
    )
    assert bad_ingest.status_code == 401

    # Valid ESP32 ingest connects hardware and derives liters from ultrasonic distance
    good_ingest = client.post(
        "/api/sensors/ingest",
        headers={"X-IoT-API-Key": "test-iot-key-123"},
        json={
            "device_id": "ESP32-SCI-ROOF-01",
            "ultrasonic_distance_cm": 25.0,  # 250 cm tank height -> 90% full = 9000 L
            "flow_rate_lpm": 14.5,
            "rainfall_mm": 6.2,
            "rain_detected": True,
            "consumption_lpm": 3.2,
            "temperature_c": 26.4,
        },
    )
    assert good_ingest.status_code == 201
    reading = good_ingest.json()["reading"]
    assert reading["is_simulated"] is False
    assert reading["tank_capacity_pct"] == 90.0
    assert reading["tank_level_liters"] == 9000.0

    live_after = client.get("/api/sensors/live", headers=headers)
    assert live_after.status_code == 200
    assert live_after.json()["hardware_connected"] is True
    assert live_after.json()["connection_status"] == "connected"
    assert live_after.json()["latest_reading"]["device_id"] == "ESP32-SCI-ROOF-01"


def test_ai_predictions_history_crud_and_exports(client: TestClient):
    admin_token = _login(client, "admin@raindrop.edu", "Admin@123")
    headers = {"Authorization": f"Bearer {admin_token}"}

    pred = client.get("/api/ai/predict?horizon_days=14", headers=headers)
    assert pred.status_code == 200
    p_data = pred.json()
    assert p_data["is_prediction"] is True
    assert len(p_data["forecast"]) == 14
    assert "Ridge Regression" in p_data["model_type"]

    anom = client.get("/api/ai/anomalies", headers=headers)
    assert anom.status_code == 200
    assert len(anom.json()["anomalies"]) >= 1

    # CRUD on daily water records
    created = client.post(
        "/api/history",
        headers=headers,
        json={
            "record_date": "2099-01-15",
            "rainfall_mm": 22.0,
            "harvested_liters": 6336.0,
            "consumed_liters": 1100.0,
            "overflow_liters": 0.0,
            "avg_tank_level_liters": 7500.0,
            "notes": "Test entry",
        },
    )
    assert created.status_code == 201
    rec_id = created.json()["id"]

    updated = client.put(
        f"/api/history/{rec_id}",
        headers=headers,
        json={"notes": "Updated test entry"},
    )
    assert updated.status_code == 200
    assert updated.json()["notes"] == "Updated test entry"

    deleted = client.delete(f"/api/history/{rec_id}", headers=headers)
    assert deleted.status_code == 204

    # CSV and PDF exports
    csv_res = client.get("/api/reports/export/csv?period=weekly", headers=headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "Harvested (L)" in csv_res.text

    pdf_res = client.get("/api/reports/export/pdf?period=monthly", headers=headers)
    assert pdf_res.status_code == 200
    assert "application/pdf" in pdf_res.headers["content-type"]
    assert pdf_res.content.startswith(b"%PDF")
