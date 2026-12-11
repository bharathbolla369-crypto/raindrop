"""Pydantic schemas for RainDrop API validation and responses."""

from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


UserRole = Literal["administrator", "faculty", "student"]
ActiveMode = Literal["simulation", "live"]
SourceMode = Literal["simulation", "live_iot"]
AlertStatus = Literal["active", "acknowledged", "resolved"]
AlertSeverity = Literal["info", "warning", "critical"]


# ---------- Auth & Users ----------

class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)
    role: UserRole = "student"
    department: str = Field(default="Environmental Engineering", max_length=120)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Please provide a valid email address.")
        return v


class UserLogin(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    role: UserRole
    department: str
    is_active: bool
    created_at: str


class UserUpdateAdmin(BaseModel):
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None
    department: Optional[str] = Field(default=None, max_length=120)


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    department: Optional[str] = Field(default=None, max_length=120)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- System Settings ----------

class SystemSettingsOut(BaseModel):
    id: int
    campus_name: str
    roof_area_sqm: float
    roof_material: str
    runoff_coefficient: float
    tank_capacity_liters: float
    tank_height_cm: float
    water_tariff_per_1000l: float
    almost_full_threshold_pct: float
    low_level_threshold_pct: float
    overflow_threshold_pct: float
    sensor_timeout_seconds: int
    active_mode: ActiveMode
    iot_api_key: str
    maintenance_interval_days: int
    last_maintenance_date: str
    updated_at: str


class SystemSettingsUpdate(BaseModel):
    campus_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    roof_area_sqm: Optional[float] = Field(default=None, gt=1, le=50000)
    roof_material: Optional[str] = Field(default=None, max_length=50)
    runoff_coefficient: Optional[float] = Field(default=None, gt=0.05, le=1.0)
    tank_capacity_liters: Optional[float] = Field(default=None, gt=50, le=1000000)
    tank_height_cm: Optional[float] = Field(default=None, gt=20, le=2000)
    water_tariff_per_1000l: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    almost_full_threshold_pct: Optional[float] = Field(default=None, ge=50.0, le=99.0)
    low_level_threshold_pct: Optional[float] = Field(default=None, ge=1.0, le=50.0)
    overflow_threshold_pct: Optional[float] = Field(default=None, ge=80.0, le=100.0)
    sensor_timeout_seconds: Optional[int] = Field(default=None, ge=10, le=3600)
    active_mode: Optional[ActiveMode] = None
    maintenance_interval_days: Optional[int] = Field(default=None, ge=1, le=365)
    last_maintenance_date: Optional[str] = None


class ModeSwitchRequest(BaseModel):
    mode: ActiveMode


# ---------- Sensors & Live Monitoring ----------

class SensorIngestPayload(BaseModel):
    device_id: str = Field(..., min_length=2, max_length=64)
    ultrasonic_distance_cm: Optional[float] = Field(default=None, ge=0, le=2000)
    tank_level_liters: Optional[float] = Field(default=None, ge=0, le=1000000)
    flow_rate_lpm: float = Field(default=0.0, ge=0, le=5000)
    rainfall_mm: float = Field(default=0.0, ge=0, le=500)
    rain_detected: bool = False
    consumption_lpm: float = Field(default=0.0, ge=0, le=5000)
    temperature_c: Optional[float] = Field(default=None, ge=-20, le=80)


class SimulateStepRequest(BaseModel):
    rainfall_intensity_mm_hr: float = Field(default=12.0, ge=0.0, le=200.0)
    consumption_lpm: float = Field(default=4.5, ge=0.0, le=200.0)


class SensorReadingOut(BaseModel):
    id: int
    device_id: str
    source_mode: SourceMode
    is_simulated: bool
    tank_level_liters: float
    tank_capacity_pct: float
    ultrasonic_distance_cm: Optional[float] = None
    flow_rate_lpm: float
    rainfall_mm: float
    rain_detected: bool
    consumption_lpm: float
    temperature_c: Optional[float] = None
    recorded_at: str


class LiveMonitoringStatusOut(BaseModel):
    active_mode: ActiveMode
    hardware_connected: bool
    connection_status: Literal["connected", "disconnected", "simulation_active"]
    last_hardware_update: Optional[str] = None
    seconds_since_last_hardware_update: Optional[int] = None
    latest_reading: Optional[SensorReadingOut] = None
    recent_readings: List[SensorReadingOut]
    tank_capacity_liters: float
    status_note: str


# ---------- Rainwater Calculator ----------

class CalculatorRequest(BaseModel):
    roof_area_sqm: float = Field(..., gt=0, le=100000)
    rainfall_mm: float = Field(..., ge=0, le=2000)
    runoff_coefficient: float = Field(..., gt=0, le=1.0)
    tank_capacity_liters: float = Field(..., gt=0, le=2000000)
    current_tank_liters: float = Field(default=0.0, ge=0, le=2000000)
    water_tariff_per_1000l: float = Field(default=2.50, ge=0, le=100)


class CalculatorResponse(BaseModel):
    harvestable_water_liters: float
    captured_in_tank_liters: float
    projected_tank_liters: float
    tank_fill_percentage: float
    potential_overflow_liters: float
    is_overflowing: bool
    estimated_cost_savings: float
    toilet_flushes_equivalent: int
    plants_watered_equivalent: int
    drinking_person_days_equivalent: int
    formula_text: str


# ---------- Water History & CRUD ----------

class DailyRecordCreate(BaseModel):
    record_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    rainfall_mm: float = Field(..., ge=0, le=1000)
    harvested_liters: float = Field(..., ge=0, le=1000000)
    consumed_liters: float = Field(..., ge=0, le=1000000)
    overflow_liters: float = Field(default=0.0, ge=0, le=1000000)
    avg_tank_level_liters: float = Field(default=5000.0, ge=0, le=1000000)
    notes: str = Field(default="", max_length=300)


class DailyRecordUpdate(BaseModel):
    rainfall_mm: Optional[float] = Field(default=None, ge=0, le=1000)
    harvested_liters: Optional[float] = Field(default=None, ge=0, le=1000000)
    consumed_liters: Optional[float] = Field(default=None, ge=0, le=1000000)
    overflow_liters: Optional[float] = Field(default=None, ge=0, le=1000000)
    avg_tank_level_liters: Optional[float] = Field(default=None, ge=0, le=1000000)
    notes: Optional[str] = Field(default=None, max_length=300)


class DailyRecordOut(BaseModel):
    id: int
    record_date: str
    rainfall_mm: float
    harvested_liters: float
    consumed_liters: float
    overflow_liters: float
    avg_tank_level_liters: float
    water_saved_liters: float
    data_source: str
    notes: str
    created_at: str


# ---------- Alerts ----------

class AlertOut(BaseModel):
    id: int
    alert_type: str
    severity: AlertSeverity
    title: str
    message: str
    source_mode: str
    status: AlertStatus
    created_at: str
    resolved_at: Optional[str] = None
