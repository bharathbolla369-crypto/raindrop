# RainDrop REST API Reference

Base URL (local): `http://localhost:8000`
Interactive OpenAPI Swagger docs: `http://localhost:8000/docs`

## Health
- `GET /health` — Returns service health and active database backend (`sqlite` or `supabase+sqlite`).

## Authentication & User Management (`/api/auth`)
- `POST /api/auth/register` — Register a `student` or `faculty` account; returns JWT + user profile.
- `POST /api/auth/login` — Authenticate with email and password; returns Bearer JWT.
- `GET /api/auth/me` — Get current authenticated user profile.
- `PATCH /api/auth/me` — Update own name or department.
- `GET /api/auth/users` *(Administrator)* — List all institutional users.
- `PATCH /api/auth/users/{user_id}` *(Administrator)* — Update user role or active status.

## Dashboard (`/api/dashboard`)
- `GET /api/dashboard/summary` — Returns 8 KPIs, 5 Recharts datasets, active alerts, and connection status.

## Live Monitoring & IoT (`/api/sensors`)
- `POST /api/sensors/ingest` *(Header: `X-IoT-API-Key`)* — Ingest physical ESP32 sensor reading (`device_id`, `ultrasonic_distance_cm` or `tank_level_liters`, `flow_rate_lpm`, `rainfall_mm`, `rain_detected`, `consumption_lpm`, `temperature_c`).
- `GET /api/sensors/live?limit=20` — Returns live monitoring status strictly for the active mode (`simulation` vs `live_iot`).
- `POST /api/sensors/simulate` — Advances Simulation Mode by one realistic physics step.
- `POST /api/sensors/mode` *(Administrator / Faculty)* — Switch between `"simulation"` and `"live"`.
- `GET /api/sensors/history` — Query historical telemetry readings filtered by `source_mode`.

## Rainwater Calculator (`/api/calculator`)
- `POST /api/calculator/compute` — Computes `Roof Area × Rainfall × Runoff Coefficient`, tank fill %, overflow, cost savings, and usage equivalents.
- `GET /api/calculator/presets` — Returns roof material coefficients, tank sizes, and climate presets.

## AI Prediction & Analytics (`/api/ai`)
- `GET /api/ai/predict?horizon_days=14` — Returns 7/14/30-day Ridge regression rainfall & demand forecasts, shortage risk dates, and confidence margins.
- `GET /api/ai/anomalies` — Returns consumption & overflow anomalies detected via Modified Z-score (MAD).
- `GET /api/ai/recommendations` — Returns prioritized water-conservation actions.

## Water History & Reports (`/api/history`, `/api/reports`)
- `GET /api/history` — Filter daily historical records by `start_date` and `end_date`.
- `POST /api/history` *(Administrator / Faculty)* — Create daily record.
- `PUT /api/history/{record_id}` *(Administrator / Faculty)* — Update daily record.
- `DELETE /api/history/{record_id}` *(Administrator)* — Delete daily record.
- `GET /api/reports/summary?period=daily|weekly|monthly` — Aggregated water metrics.
- `GET /api/reports/export/csv?period=daily|weekly|monthly` — Download CSV report.
- `GET /api/reports/export/pdf?period=daily|weekly|monthly` — Download formatted PDF report.

## Alerts & Settings (`/api/alerts`, `/api/settings`)
- `GET /api/alerts` — List alerts filtered by `status` and `severity`.
- `POST /api/alerts/evaluate` — Trigger rule engine re-evaluation.
- `PATCH /api/alerts/{alert_id}/acknowledge` — Acknowledge active alert.
- `PATCH /api/alerts/{alert_id}/resolve` *(Administrator / Faculty)* — Resolve alert.
- `GET /api/settings` — Fetch catchment, tank, threshold, and IoT settings.
- `PUT /api/settings` *(Administrator / Faculty)* — Update system calibration.
- `POST /api/settings/rotate-iot-key` *(Administrator)* — Generate a new `X-IoT-API-Key`.
