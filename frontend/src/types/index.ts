export type UserRole = "administrator" | "faculty" | "student";
export type ActiveMode = "simulation" | "live";
export type AlertStatus = "active" | "acknowledged" | "resolved";
export type AlertSeverity = "info" | "warning" | "critical";

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  department: string;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface SystemSettings {
  id: number;
  campus_name: string;
  roof_area_sqm: number;
  roof_material: string;
  runoff_coefficient: number;
  tank_capacity_liters: number;
  tank_height_cm: number;
  water_tariff_per_1000l: number;
  almost_full_threshold_pct: number;
  low_level_threshold_pct: number;
  overflow_threshold_pct: number;
  sensor_timeout_seconds: number;
  active_mode: ActiveMode;
  iot_api_key: string;
  maintenance_interval_days: number;
  last_maintenance_date: string;
  updated_at: string;
}

export interface SensorReading {
  id: number;
  device_id: string;
  source_mode: "simulation" | "live_iot";
  is_simulated: boolean;
  tank_level_liters: number;
  tank_capacity_pct: number;
  ultrasonic_distance_cm: number | null;
  flow_rate_lpm: number;
  rainfall_mm: number;
  rain_detected: boolean;
  consumption_lpm: number;
  temperature_c: number | null;
  recorded_at: string;
}

export interface LiveMonitoringStatus {
  active_mode: ActiveMode;
  hardware_connected: boolean;
  connection_status: "connected" | "disconnected" | "simulation_active";
  last_hardware_update: string | null;
  seconds_since_last_hardware_update: number | null;
  latest_reading: SensorReading | null;
  recent_readings: SensorReading[];
  tank_capacity_liters: number;
  status_note: string;
}

export interface AlertItem {
  id: number;
  alert_type: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  source_mode: string;
  status: AlertStatus;
  created_at: string;
  resolved_at: string | null;
}

export interface DashboardSummary {
  campus_name: string;
  active_mode: ActiveMode;
  hardware_connected: boolean;
  connection_status: string;
  kpis: {
    current_tank_liters: number;
    current_tank_pct: number;
    tank_capacity_liters: number;
    total_water_collected_liters: number;
    daily_rainfall_mm: number;
    today_consumption_liters: number;
    total_consumption_liters: number;
    available_capacity_liters: number;
    water_saved_liters: number;
    estimated_cost_savings: number;
    overflow_alerts_count: number;
    active_alerts_count: number;
    system_status: string;
  };
  charts: {
    daily_rainfall: Array<{ date: string; full_date: string; rainfall_mm: number; harvested_liters: number }>;
    weekly_collection: Array<{ week: string; collected_liters: number; overflow_liters: number }>;
    monthly_consumption: Array<{ month: string; consumed_liters: number; harvested_liters: number }>;
    tank_capacity: Array<{ name: string; value: number }>;
    water_savings: Array<{ month: string; saved_liters: number; cost_savings: number }>;
  };
  active_alerts: AlertItem[];
}

export interface CalculatorResult {
  harvestable_water_liters: number;
  captured_in_tank_liters: number;
  projected_tank_liters: number;
  tank_fill_percentage: number;
  potential_overflow_liters: number;
  is_overflowing: boolean;
  estimated_cost_savings: number;
  toilet_flushes_equivalent: number;
  plants_watered_equivalent: number;
  drinking_person_days_equivalent: number;
  formula_text: string;
}

export interface ForecastPoint {
  date: string;
  is_prediction: boolean;
  predicted_rainfall_mm: number;
  rainfall_lower_mm: number;
  rainfall_upper_mm: number;
  predicted_harvest_liters: number;
  predicted_demand_liters: number;
  demand_lower_liters: number;
  demand_upper_liters: number;
  projected_tank_liters: number;
  projected_tank_pct: number;
  projected_overflow_liters: number;
}

export interface AiPredictionResponse {
  is_prediction: boolean;
  model_type: string;
  training_samples: number;
  rain_rmse_mm: number;
  demand_rmse_liters: number;
  forecast: ForecastPoint[];
  weekly_summary: {
    predicted_rainfall_mm: number;
    predicted_harvest_liters: number;
    predicted_demand_liters: number;
    net_balance_liters: number;
  };
  monthly_projection: {
    predicted_harvest_liters: number;
    predicted_demand_liters: number;
    estimated_cost_savings: number;
  };
  shortage_risk: {
    at_risk: boolean;
    risk_level: string;
    shortage_dates: string[];
    overflow_risk_dates: string[];
    threshold_liters: number;
  };
  disclaimer: string;
}

export interface AnomalyItem {
  date: string;
  metric: string;
  observed_value: number;
  baseline_value: number;
  z_score: number;
  severity: AlertSeverity;
  explanation: string;
}

export interface RecommendationItem {
  id: string;
  priority: "high" | "medium" | "low";
  category: string;
  title: string;
  detail: string;
  estimated_impact: string;
}

export interface DailyWaterRecord {
  id: number;
  record_date: string;
  rainfall_mm: number;
  harvested_liters: number;
  consumed_liters: number;
  overflow_liters: number;
  avg_tank_level_liters: number;
  water_saved_liters: number;
  data_source: string;
  notes: string;
  created_at: string;
}

export interface ReportSummary {
  campus_name: string;
  period_type: "daily" | "weekly" | "monthly";
  generated_at: string;
  totals: {
    total_rainfall_mm: number;
    total_harvested_liters: number;
    total_consumed_liters: number;
    total_overflow_liters: number;
    total_water_saved_liters: number;
    total_cost_savings: number;
  };
  rows: Array<{
    period: string;
    days_count: number;
    rainfall_mm: number;
    harvested_liters: number;
    consumed_liters: number;
    overflow_liters: number;
    water_saved_liters: number;
    estimated_cost_savings: number;
  }>;
}
