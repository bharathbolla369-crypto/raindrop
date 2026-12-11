"""AI Rainfall Forecasting, Demand Prediction, Shortage Risk, Anomaly Detection & Recommendations."""

from datetime import date, timedelta
import math
from statistics import mean, median, stdev
from typing import Any, Dict, List

import numpy as np
from sklearn.linear_model import Ridge

from ..database import db_session, rows_to_list
from .sensor_service import get_system_settings_row


def _build_feature_row(day_index: int, target_date: date, lag1: float, lag3_mean: float, lag7_mean: float) -> List[float]:
    """Construct regression features: trend, harmonic seasonality, weekday indicator, and rolling lags."""
    weekday = 1.0 if target_date.weekday() < 5 else 0.0
    sin_14 = math.sin(2.0 * math.pi * day_index / 14.0)
    cos_14 = math.cos(2.0 * math.pi * day_index / 14.0)
    sin_30 = math.sin(2.0 * math.pi * day_index / 30.0)
    cos_30 = math.cos(2.0 * math.pi * day_index / 30.0)
    return [float(day_index), weekday, sin_14, cos_14, sin_30, cos_30, lag1, lag3_mean, lag7_mean]


def generate_ai_forecast(horizon_days: int = 14) -> Dict[str, Any]:
    """
    Train Ridge regression models on actual historical daily_water_records
    to forecast rainfall (mm), harvestable water (L), demand (L), and tank trajectory.
    """
    horizon_days = max(7, min(30, horizon_days))
    settings_row = get_system_settings_row()
    roof_area = float(settings_row["roof_area_sqm"])
    runoff = float(settings_row["runoff_coefficient"])
    tank_cap = float(settings_row["tank_capacity_liters"])
    low_thr_liters = (float(settings_row["low_level_threshold_pct"]) / 100.0) * tank_cap

    with db_session() as conn:
        records = rows_to_list(
            conn.execute(
                "SELECT * FROM daily_water_records ORDER BY record_date ASC"
            ).fetchall()
        )

    if len(records) < 10:
        return {
            "is_prediction": True,
            "model_type": "Insufficient Historical Data (<10 days)",
            "training_samples": len(records),
            "forecast": [],
            "weekly_summary": {},
            "monthly_projection": {},
            "shortage_risk": {"at_risk": False, "days_until_low": None, "risk_level": "unknown"},
            "disclaimer": "AI predictions require at least 10 days of recorded historical data.",
        }

    rain_series = [float(r["rainfall_mm"]) for r in records]
    demand_series = [float(r["consumed_liters"]) for r in records]
    dates = [date.fromisoformat(r["record_date"]) for r in records]

    # Build supervised training matrix starting at index 7 (for 7-day rolling lags)
    X_rain, y_rain = [], []
    X_dem, y_dem = [], []
    for i in range(7, len(records)):
        r_lag1 = rain_series[i - 1]
        r_lag3 = mean(rain_series[i - 3 : i])
        r_lag7 = mean(rain_series[i - 7 : i])
        X_rain.append(_build_feature_row(i, dates[i], r_lag1, r_lag3, r_lag7))
        y_rain.append(rain_series[i])

        d_lag1 = demand_series[i - 1]
        d_lag3 = mean(demand_series[i - 3 : i])
        d_lag7 = mean(demand_series[i - 7 : i])
        X_dem.append(_build_feature_row(i, dates[i], d_lag1, d_lag3, d_lag7))
        y_dem.append(demand_series[i])

    X_rain_np = np.array(X_rain, dtype=float)
    y_rain_np = np.array(y_rain, dtype=float)
    X_dem_np = np.array(X_dem, dtype=float)
    y_dem_np = np.array(y_dem, dtype=float)

    rain_model = Ridge(alpha=5.0)
    rain_model.fit(X_rain_np, y_rain_np)
    rain_resid_std = float(np.std(y_rain_np - rain_model.predict(X_rain_np)))

    demand_model = Ridge(alpha=3.0)
    demand_model.fit(X_dem_np, y_dem_np)
    demand_resid_std = float(np.std(y_dem_np - demand_model.predict(X_dem_np)))

    # Recursive multi-step forecast starting from the most recent tank level
    current_tank = float(records[-1]["avg_tank_level_liters"])
    sim_rain_hist = list(rain_series)
    sim_dem_hist = list(demand_series)
    last_date = dates[-1]

    forecast_points: List[Dict[str, Any]] = []
    shortage_dates: List[str] = []
    overflow_dates: List[str] = []

    for step in range(1, horizon_days + 1):
        idx = len(records) - 1 + step
        f_date = last_date + timedelta(days=step)

        r_feat = np.array(
            [_build_feature_row(idx, f_date, sim_rain_hist[-1], mean(sim_rain_hist[-3:]), mean(sim_rain_hist[-7:]))]
        )
        pred_rain = max(0.0, float(rain_model.predict(r_feat)[0]))
        # Confidence margin widens slightly with forecast step
        rain_margin = 1.28 * rain_resid_std * math.sqrt(1 + step * 0.05)

        d_feat = np.array(
            [_build_feature_row(idx, f_date, sim_dem_hist[-1], mean(sim_dem_hist[-3:]), mean(sim_dem_hist[-7:]))]
        )
        pred_demand = max(200.0, float(demand_model.predict(d_feat)[0]))
        demand_margin = 1.28 * demand_resid_std * math.sqrt(1 + step * 0.04)

        pred_harvest = round(roof_area * pred_rain * runoff, 1)
        available_space = max(0.0, tank_cap - current_tank)
        captured = min(pred_harvest, available_space + pred_demand * 0.35)
        pred_overflow = max(0.0, pred_harvest - captured)
        current_tank = max(0.0, min(tank_cap, current_tank + captured - pred_demand))

        if current_tank <= low_thr_liters:
            shortage_dates.append(f_date.isoformat())
        if pred_overflow > 0:
            overflow_dates.append(f_date.isoformat())

        sim_rain_hist.append(pred_rain)
        sim_dem_hist.append(pred_demand)

        forecast_points.append(
            {
                "date": f_date.isoformat(),
                "is_prediction": True,
                "predicted_rainfall_mm": round(pred_rain, 1),
                "rainfall_lower_mm": round(max(0.0, pred_rain - rain_margin), 1),
                "rainfall_upper_mm": round(pred_rain + rain_margin, 1),
                "predicted_harvest_liters": pred_harvest,
                "predicted_demand_liters": round(pred_demand, 1),
                "demand_lower_liters": round(max(100.0, pred_demand - demand_margin), 1),
                "demand_upper_liters": round(pred_demand + demand_margin, 1),
                "projected_tank_liters": round(current_tank, 1),
                "projected_tank_pct": round((current_tank / tank_cap) * 100.0, 1),
                "projected_overflow_liters": round(pred_overflow, 1),
            }
        )

    next_7 = forecast_points[:7]
    weekly_harvest = round(sum(p["predicted_harvest_liters"] for p in next_7), 1)
    weekly_demand = round(sum(p["predicted_demand_liters"] for p in next_7), 1)
    weekly_rain = round(sum(p["predicted_rainfall_mm"] for p in next_7), 1)

    avg_daily_harvest = sum(p["predicted_harvest_liters"] for p in forecast_points) / len(forecast_points)
    avg_daily_demand = sum(p["predicted_demand_liters"] for p in forecast_points) / len(forecast_points)

    monthly_harvest = round(avg_daily_harvest * 30, 1)
    monthly_demand = round(avg_daily_demand * 30, 1)

    if len(shortage_dates) >= 4:
        risk_level = "high"
    elif len(shortage_dates) >= 1:
        risk_level = "moderate"
    else:
        risk_level = "low"

    return {
        "is_prediction": True,
        "model_type": "Ridge Regression with Harmonic Seasonality & Rolling Lag Features (scikit-learn)",
        "training_samples": len(records),
        "rain_rmse_mm": round(rain_resid_std, 2),
        "demand_rmse_liters": round(demand_resid_std, 1),
        "forecast": forecast_points,
        "weekly_summary": {
            "predicted_rainfall_mm": weekly_rain,
            "predicted_harvest_liters": weekly_harvest,
            "predicted_demand_liters": weekly_demand,
            "net_balance_liters": round(weekly_harvest - weekly_demand, 1),
        },
        "monthly_projection": {
            "predicted_harvest_liters": monthly_harvest,
            "predicted_demand_liters": monthly_demand,
            "estimated_cost_savings": round((min(monthly_harvest, monthly_demand) / 1000.0) * float(settings_row["water_tariff_per_1000l"]), 2),
        },
        "shortage_risk": {
            "at_risk": len(shortage_dates) > 0,
            "risk_level": risk_level,
            "shortage_dates": shortage_dates,
            "overflow_risk_dates": overflow_dates,
            "threshold_liters": round(low_thr_liters, 1),
        },
        "disclaimer": "All values in this module are statistical ML forecasts trained on historical campus records — not live sensor measurements.",
    }


def detect_anomalies() -> Dict[str, Any]:
    """Detect consumption and rainfall anomalies using Modified Z-Score (MAD) and standard Z-score."""
    with db_session() as conn:
        records = rows_to_list(
            conn.execute("SELECT * FROM daily_water_records ORDER BY record_date DESC LIMIT 60").fetchall()
        )

    if len(records) < 7:
        return {"anomalies": [], "baseline_consumption_liters": 0.0, "samples_analyzed": len(records)}

    consumed_vals = [float(r["consumed_liters"]) for r in records]
    med_c = median(consumed_vals)
    abs_devs = [abs(x - med_c) for x in consumed_vals]
    mad = median(abs_devs) or 1.0
    avg_c = mean(consumed_vals)
    sd_c = stdev(consumed_vals) if len(consumed_vals) > 1 else 1.0

    anomalies: List[Dict[str, Any]] = []
    for r in records:
        c = float(r["consumed_liters"])
        mod_z = 0.6745 * (c - med_c) / mad
        z = (c - avg_c) / sd_c if sd_c > 0 else 0.0

        if mod_z >= 2.8 or z >= 2.1:
            anomalies.append(
                {
                    "date": r["record_date"],
                    "metric": "water_consumption",
                    "observed_value": round(c, 1),
                    "baseline_value": round(med_c, 1),
                    "z_score": round(max(mod_z, z), 2),
                    "severity": "critical" if max(mod_z, z) >= 3.5 else "warning",
                    "explanation": f"Consumption ({c:,.0f} L) spiked {c / max(1.0, med_c):.1f}x above campus median ({med_c:,.0f} L).",
                }
            )
        elif float(r["overflow_liters"]) >= 1500.0:
            anomalies.append(
                {
                    "date": r["record_date"],
                    "metric": "tank_overflow",
                    "observed_value": round(float(r["overflow_liters"]), 1),
                    "baseline_value": 0.0,
                    "z_score": 2.5,
                    "severity": "warning",
                    "explanation": f"Significant storm overflow ({float(r['overflow_liters']):,.0f} L) exceeded storage tank capacity.",
                }
            )

    return {
        "anomalies": anomalies,
        "baseline_consumption_liters": round(med_c, 1),
        "mean_consumption_liters": round(avg_c, 1),
        "samples_analyzed": len(records),
    }


def generate_smart_recommendations() -> List[Dict[str, Any]]:
    """Produce actionable conservation recommendations grounded in forecast, anomalies, and system config."""
    settings_row = get_system_settings_row()
    forecast_data = generate_ai_forecast(14)
    anomaly_data = detect_anomalies()

    recs: List[Dict[str, Any]] = []
    weekly = forecast_data.get("weekly_summary", {})
    shortage = forecast_data.get("shortage_risk", {})

    if shortage.get("at_risk"):
        recs.append(
            {
                "id": "shortage-mitigation",
                "priority": "high",
                "category": "Demand Management",
                "title": "Pre-Emptive Non-Potable Conservation Window",
                "detail": (
                    f"AI forecast indicates tank reserves may drop below {shortage.get('threshold_liters', 0):,.0f} L "
                    f"on {len(shortage.get('shortage_dates', []))} day(s) in the next 2 weeks. "
                    "Shift landscape irrigation to greywater or reduce turf watering by 30%."
                ),
                "estimated_impact": "Saves ~350–500 L/day during dry spells",
            }
        )

    if shortage.get("overflow_risk_dates"):
        recs.append(
            {
                "id": "overflow-capture",
                "priority": "medium",
                "category": "Storage Optimization",
                "title": "Add Recharge Pit / Secondary Buffer Tank",
                "detail": (
                    f"Storm runoff is projected to exceed tank capacity on {len(shortage['overflow_risk_dates'])} day(s). "
                    "Route overflow pipe to campus groundwater recharge well or add a 2,500 L auxiliary tank."
                ),
                "estimated_impact": "Captures up to 100% of monsoon roof runoff",
            }
        )

    if float(settings_row["runoff_coefficient"]) < 0.85:
        recs.append(
            {
                "id": "catchment-coating",
                "priority": "medium",
                "category": "Catchment Efficiency",
                "title": "Improve Rooftop Runoff Surface Coating",
                "detail": (
                    f"Current runoff coefficient is {settings_row['runoff_coefficient']:.2f}. "
                    "Sealing porous concrete or cleaning gutter screens can raise effective capture toward 0.88–0.90."
                ),
                "estimated_impact": "+8% to +12% harvestable rainwater yield",
            }
        )

    if anomaly_data["anomalies"]:
        recs.append(
            {
                "id": "leak-audit",
                "priority": "high",
                "category": "Leak & Anomaly Audit",
                "title": "Inspect Restroom & Lab Lines for Anomalous Draw",
                "detail": anomaly_data["anomalies"][0]["explanation"],
                "estimated_impact": "Prevents 1,000+ L/event silent water loss",
            }
        )

    if weekly.get("net_balance_liters", 0) >= 0:
        recs.append(
            {
                "id": "surplus-utilization",
                "priority": "low",
                "category": "Campus Sustainability",
                "title": "Schedule Bio-Garden & Cooling Tower Rainwater Feed",
                "detail": (
                    f"7-day predicted harvest ({weekly.get('predicted_harvest_liters', 0):,.0f} L) covers "
                    f"campus demand ({weekly.get('predicted_demand_liters', 0):,.0f} L). Maximize municipal water offset."
                ),
                "estimated_impact": "100% municipal offset for non-potable campus loops",
            }
        )

    recs.append(
        {
            "id": "first-flush-maintenance",
            "priority": "low",
            "category": "Water Quality",
            "title": "Verify First-Flush Diverter & Bio-Sand Filter",
            "detail": "Discard initial 1–2 mm of roof wash after dry spells to keep turbidity low before tank entry.",
            "estimated_impact": "Extends filter media life and improves clarity",
        }
    )
    return recs
