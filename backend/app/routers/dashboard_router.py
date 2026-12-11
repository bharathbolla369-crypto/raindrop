"""Main Dashboard KPIs and multi-chart analytics routes."""

from datetime import datetime
from typing import Any, Dict, List
from fastapi import APIRouter, Depends

from ..auth import get_current_user
from ..database import db_session, rows_to_list
from ..services.sensor_service import get_live_monitoring_status, get_system_settings_row


router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary(_user=Depends(get_current_user)) -> Dict[str, Any]:
    settings_row = get_system_settings_row()
    live_status = get_live_monitoring_status(limit=15)
    latest = live_status["latest_reading"]

    tank_capacity = float(settings_row["tank_capacity_liters"])
    tariff = float(settings_row["water_tariff_per_1000l"])

    with db_session() as conn:
        records = rows_to_list(
            conn.execute("SELECT * FROM daily_water_records ORDER BY record_date ASC").fetchall()
        )
        active_alerts = rows_to_list(
            conn.execute(
                "SELECT * FROM alerts WHERE status IN ('active', 'acknowledged') ORDER BY created_at DESC"
            ).fetchall()
        )

    total_collected = round(sum(float(r["harvested_liters"]) for r in records), 1)
    total_consumed = round(sum(float(r["consumed_liters"]) for r in records), 1)
    total_saved = round(sum(float(r["water_saved_liters"]) for r in records), 1)
    latest_day = records[-1] if records else None

    if latest:
        current_tank_liters = latest["tank_level_liters"]
        current_tank_pct = latest["tank_capacity_pct"]
        current_daily_rain = latest_day["rainfall_mm"] if latest_day else latest["rainfall_mm"]
    else:
        current_tank_liters = round(float(latest_day["avg_tank_level_liters"]), 1) if latest_day else 0.0
        current_tank_pct = round((current_tank_liters / tank_capacity) * 100.0, 1) if tank_capacity > 0 else 0.0
        current_daily_rain = float(latest_day["rainfall_mm"]) if latest_day else 0.0

    available_capacity = round(max(0.0, tank_capacity - current_tank_liters), 1)
    overflow_alerts_count = sum(
        1 for a in active_alerts if a["alert_type"] in ("possible_overflow", "tank_almost_full")
    )

    # 1. Daily rainfall chart (last 14 days)
    daily_rainfall_chart = [
        {
            "date": r["record_date"][5:],
            "full_date": r["record_date"],
            "rainfall_mm": round(float(r["rainfall_mm"]), 1),
            "harvested_liters": round(float(r["harvested_liters"]), 1),
        }
        for r in records[-14:]
    ]

    # 2. Weekly water collection chart (last 8 ISO weeks)
    weekly_map: Dict[str, Dict[str, Any]] = {}
    for r in records:
        dt = datetime.strptime(r["record_date"], "%Y-%m-%d").date()
        yr, wk, _ = dt.isocalendar()
        key = f"W{wk:02d}"
        if key not in weekly_map:
            weekly_map[key] = {"week": key, "collected_liters": 0.0, "overflow_liters": 0.0}
        weekly_map[key]["collected_liters"] += float(r["harvested_liters"])
        weekly_map[key]["overflow_liters"] += float(r["overflow_liters"])
    weekly_collection_chart = [
        {
            "week": v["week"],
            "collected_liters": round(v["collected_liters"], 1),
            "overflow_liters": round(v["overflow_liters"], 1),
        }
        for v in list(weekly_map.values())[-8:]
    ]

    # 3. Monthly water consumption & savings chart
    monthly_map: Dict[str, Dict[str, Any]] = {}
    for r in records:
        month_key = r["record_date"][:7]
        if month_key not in monthly_map:
            monthly_map[month_key] = {
                "month": month_key,
                "consumed_liters": 0.0,
                "harvested_liters": 0.0,
                "saved_liters": 0.0,
            }
        monthly_map[month_key]["consumed_liters"] += float(r["consumed_liters"])
        monthly_map[month_key]["harvested_liters"] += float(r["harvested_liters"])
        monthly_map[month_key]["saved_liters"] += float(r["water_saved_liters"])

    monthly_consumption_chart = []
    water_savings_chart = []
    for v in monthly_map.values():
        monthly_consumption_chart.append(
            {
                "month": v["month"],
                "consumed_liters": round(v["consumed_liters"], 1),
                "harvested_liters": round(v["harvested_liters"], 1),
            }
        )
        water_savings_chart.append(
            {
                "month": v["month"],
                "saved_liters": round(v["saved_liters"], 1),
                "cost_savings": round((v["saved_liters"] / 1000.0) * tariff, 2),
            }
        )

    # 4. Tank capacity breakdown chart
    tank_capacity_chart = [
        {"name": "Stored Water", "value": round(current_tank_liters, 1)},
        {"name": "Available Capacity", "value": available_capacity},
    ]

    return {
        "campus_name": settings_row["campus_name"],
        "active_mode": live_status["active_mode"],
        "hardware_connected": live_status["hardware_connected"],
        "connection_status": live_status["connection_status"],
        "kpis": {
            "current_tank_liters": round(current_tank_liters, 1),
            "current_tank_pct": current_tank_pct,
            "tank_capacity_liters": tank_capacity,
            "total_water_collected_liters": total_collected,
            "daily_rainfall_mm": round(current_daily_rain, 1),
            "today_consumption_liters": round(float(latest_day["consumed_liters"]), 1) if latest_day else 0.0,
            "total_consumption_liters": total_consumed,
            "available_capacity_liters": available_capacity,
            "water_saved_liters": total_saved,
            "estimated_cost_savings": round((total_saved / 1000.0) * tariff, 2),
            "overflow_alerts_count": overflow_alerts_count,
            "active_alerts_count": len(active_alerts),
            "system_status": (
                "Attention Required"
                if any(a["severity"] == "critical" for a in active_alerts)
                else ("Simulation Active" if live_status["active_mode"] == "simulation" else "Operational")
            ),
        },
        "charts": {
            "daily_rainfall": daily_rainfall_chart,
            "weekly_collection": weekly_collection_chart,
            "monthly_consumption": monthly_consumption_chart,
            "tank_capacity": tank_capacity_chart,
            "water_savings": water_savings_chart,
        },
        "active_alerts": active_alerts[:5],
    }
