# RainDrop — Smart Rainwater Harvesting & Water Management System

**RainDrop** is a full-stack AI + IoT rainwater harvesting and water conservation platform built for schools, colleges, homes, and institutional campuses.

## Key Features
- **Interactive Dashboard**: 8 real-time KPIs and 5 interactive Recharts visualizations (daily rainfall, weekly collection, monthly consumption, tank capacity split, and water savings analysis).
- **Dual-Mode Live Monitoring**:
  - **Simulation Mode**: Physics-based telemetry generator for classroom and campus demonstrations.
  - **Live IoT Mode**: Real-time ingestion from ESP32 microcontrollers (`HC-SR04` ultrasonic level sensor, `YF-S201` inflow/outflow meters, rain sensor) with strict data provenance and automatic disconnect alerts.
- **Rainwater Harvesting Calculator**: Instant calculation of $\text{Harvestable Water (L)} = \text{Roof Area (m}^2\text{)} \times \text{Rainfall (mm)} \times \text{Runoff Coefficient}$, tank fill percentage, overflow risk, utility bill savings, and real-world conservation equivalents.
- **AI Water Prediction & Anomaly Detection**: `scikit-learn` Ridge regression with harmonic seasonality and rolling lag features for 7/14/30-day rainfall & demand forecasting, shortage risk detection, Modified Z-score (MAD) leak/consumption anomaly detection, and prioritized recommendations.
- **Smart Alert System**: Automated alerts for tank almost full, low reserve, overflow risk, unusual consumption, ESP32 sensor disconnection, and filter maintenance reminders.
- **Role-Based Access Control & Reporting**: `Administrator`, `Faculty`, and `Student` roles with JWT authentication, water history CRUD, and downloadable **PDF** & **CSV** reports.

## Repository Structure
- `frontend/` — React 18, TypeScript, Tailwind CSS, Recharts, Lucide Icons
- `backend/` — Python FastAPI, SQLite/Supabase adapter, scikit-learn AI engine, ReportLab PDF generator, Pytest suite
- `iot/` — ESP32 Arduino firmware (`raindrop_esp32.ino`), optional MQTT bridge, and wiring diagram
- `database/` — PostgreSQL / Supabase schema (`supabase_schema.sql`) with RLS policies
- `docs/` — Architecture diagrams, REST API reference, and Vercel/Render deployment guide

## Quick Start
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for local startup, Supabase setup, and cloud deployment instructions, and [iot/HARDWARE_SETUP.md](iot/HARDWARE_SETUP.md) for ESP32 wiring.
