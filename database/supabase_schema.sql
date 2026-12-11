-- RainDrop Smart Rainwater Harvesting System
-- Supabase / PostgreSQL Schema with Row-Level Security (RLS)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users & Role-Based Access
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('administrator', 'faculty', 'student')) DEFAULT 'student',
    department TEXT DEFAULT 'Environmental Engineering',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. System Configuration (Campus Building / Tank Setup)
CREATE TABLE IF NOT EXISTS system_settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    campus_name TEXT NOT NULL DEFAULT 'GreenTech Campus — Science Block',
    roof_area_sqm DOUBLE PRECISION NOT NULL DEFAULT 320.0,
    roof_material TEXT NOT NULL DEFAULT 'metal_sheet',
    runoff_coefficient DOUBLE PRECISION NOT NULL DEFAULT 0.90,
    tank_capacity_liters DOUBLE PRECISION NOT NULL DEFAULT 10000.0,
    tank_height_cm DOUBLE PRECISION NOT NULL DEFAULT 250.0,
    water_tariff_per_1000l DOUBLE PRECISION NOT NULL DEFAULT 2.50,
    almost_full_threshold_pct DOUBLE PRECISION NOT NULL DEFAULT 85.0,
    low_level_threshold_pct DOUBLE PRECISION NOT NULL DEFAULT 20.0,
    overflow_threshold_pct DOUBLE PRECISION NOT NULL DEFAULT 96.0,
    sensor_timeout_seconds INTEGER NOT NULL DEFAULT 45,
    active_mode TEXT NOT NULL CHECK (active_mode IN ('simulation', 'live')) DEFAULT 'simulation',
    iot_api_key TEXT NOT NULL DEFAULT 'raindrop-esp32-dev-key-2026',
    maintenance_interval_days INTEGER NOT NULL DEFAULT 30,
    last_maintenance_date DATE NOT NULL DEFAULT CURRENT_DATE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Sensor Readings (Strictly separated by source_mode: 'simulation' or 'live_iot')
CREATE TABLE IF NOT EXISTS sensor_readings (
    id BIGSERIAL PRIMARY KEY,
    device_id TEXT NOT NULL,
    source_mode TEXT NOT NULL CHECK (source_mode IN ('simulation', 'live_iot')),
    tank_level_liters DOUBLE PRECISION NOT NULL CHECK (tank_level_liters >= 0),
    tank_capacity_pct DOUBLE PRECISION NOT NULL CHECK (tank_capacity_pct >= 0 AND tank_capacity_pct <= 100),
    ultrasonic_distance_cm DOUBLE PRECISION,
    flow_rate_lpm DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (flow_rate_lpm >= 0),
    rainfall_mm DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (rainfall_mm >= 0),
    rain_detected BOOLEAN NOT NULL DEFAULT FALSE,
    consumption_lpm DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (consumption_lpm >= 0),
    temperature_c DOUBLE PRECISION,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sensor_readings_recorded_at ON sensor_readings (recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_source_mode ON sensor_readings (source_mode, recorded_at DESC);

-- 4. Daily Water & Rainfall Ledger (Historical Records)
CREATE TABLE IF NOT EXISTS daily_water_records (
    id BIGSERIAL PRIMARY KEY,
    record_date DATE UNIQUE NOT NULL,
    rainfall_mm DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (rainfall_mm >= 0),
    harvested_liters DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (harvested_liters >= 0),
    consumed_liters DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (consumed_liters >= 0),
    overflow_liters DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (overflow_liters >= 0),
    avg_tank_level_liters DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    water_saved_liters DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    data_source TEXT NOT NULL CHECK (data_source IN ('historical_campus', 'simulation', 'live_iot', 'manual')) DEFAULT 'historical_campus',
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_daily_records_date ON daily_water_records (record_date DESC);

-- 5. Smart Alerts
CREATE TABLE IF NOT EXISTS alerts (
    id BIGSERIAL PRIMARY KEY,
    alert_type TEXT NOT NULL CHECK (alert_type IN (
        'tank_almost_full',
        'tank_low',
        'possible_overflow',
        'unusual_consumption',
        'sensor_disconnected',
        'maintenance_reminder'
    )),
    severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    source_mode TEXT NOT NULL CHECK (source_mode IN ('simulation', 'live_iot', 'system')) DEFAULT 'system',
    status TEXT NOT NULL CHECK (status IN ('active', 'acknowledged', 'resolved')) DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_alerts_status_created ON alerts (status, created_at DESC);

-- 6. Enable RLS (Recommended for Supabase)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE sensor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_water_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;

-- Example RLS Policies (backend uses service_role key; anon/authenticated clients get read-only telemetry)
CREATE POLICY "Authenticated read sensor_readings"
    ON sensor_readings FOR SELECT
    USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated read daily_water_records"
    ON daily_water_records FOR SELECT
    USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated read alerts"
    ON alerts FOR SELECT
    USING (auth.role() = 'authenticated');
