# RainDrop System Architecture

## 1. High-Level Architecture Diagram

```mermaid
flowchart TB
    subgraph FIELD["IoT & Edge Layer"]
        ESP["ESP32 Microcontroller<br/>Ultrasonic + Flow + Rain Sensors"]
        MQTT["Optional MQTT Bridge<br/>(iot/mqtt_bridge.py)"]
        ESP -->|HTTP POST + X-IoT-API-Key| API
        ESP -.->|MQTT Publish| MQTT
        MQTT -->|HTTP POST| API
    end

    subgraph FRONTEND["Frontend (React + TypeScript + Tailwind + Recharts)"]
        LAND["Landing & Auth Pages"]
        DASH["Main Dashboard (8 KPIs + 5 Charts)"]
        MON["Live Monitoring (Simulation vs Live IoT)"]
        CALC["Interactive Rainwater Calculator"]
        AIPAGE["AI Prediction & Anomaly View"]
        HIST["History, Alerts, Reports (PDF/CSV) & Settings"]
    end

    subgraph BACKEND["Backend (Python FastAPI)"]
        API["REST API Routers + JWT/RBAC"]
        SENS["Sensor Service & Disconnect Watchdog"]
        SIM["Physics Simulation Engine"]
        AI["Scikit-Learn Ridge Forecast & MAD Anomaly Engine"]
        ALERT["Smart Alert Rule Engine"]
        REP["ReportLab PDF & CSV Exporter"]
    end

    subgraph DATA["Persistence Layer"]
        SQLITE[("Local SQLite (Default)")]
        SUPA[("Supabase PostgreSQL + RLS (Optional)")]
    end

    FRONTEND <-->|JSON / Bearer JWT| API
    API --> SENS
    API --> SIM
    API --> AI
    API --> ALERT
    API --> REP
    SENS --> SQLITE
    SENS -.->|REST Mirror when configured| SUPA
    AI --> SQLITE
    ALERT --> SQLITE
    REP --> SQLITE
```

## 2. Core Design Principles
- **Strict Data Provenance**: Every telemetry row carries `source_mode` (`simulation` vs `live_iot`). In `Live IoT Mode`, the system never displays simulated readings or claims hardware is connected unless a genuine hardware packet arrived within `sensor_timeout_seconds`.
- **Transparent AI Forecasting**: Predictions use `scikit-learn` Ridge Regression over harmonic seasonal features ($\sin/\cos$ cycles), weekday flags, and 1/3/7-day rolling lags trained on historical records. All forecast responses set `is_prediction: true` and carry confidence intervals.
- **Role-Based Access Control (RBAC)**:
  - `administrator`: Full system configuration, user role management, IoT key rotation, CRUD, report exports.
  - `faculty`: System calibration, monitoring mode switching, alert resolution, manual history logging, report exports.
  - `student`: Dashboard, live monitoring, calculator, AI forecasts, alerts acknowledgement, report viewing/exports.
