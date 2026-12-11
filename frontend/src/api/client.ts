import type {
  ActiveMode,
  AiPredictionResponse,
  AlertItem,
  AnomalyItem,
  AuthResponse,
  CalculatorResult,
  DailyWaterRecord,
  DashboardSummary,
  LiveMonitoringStatus,
  RecommendationItem,
  ReportSummary,
  SystemSettings,
  User,
  UserRole,
} from "../types";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, "") || "http://localhost:8000";

const TOKEN_STORAGE_KEY = "raindrop_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errData = await response.json();
      if (typeof errData?.detail === "string") {
        message = errData.detail;
      } else if (Array.isArray(errData?.detail)) {
        message = errData.detail.map((d: { msg?: string }) => d.msg).join(", ");
      }
    } catch {
      // Fallback to status text
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    role: UserRole;
    department: string;
  }) =>
    request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getMe: () => request<User>("/api/auth/me"),
  updateProfile: (payload: { full_name?: string; department?: string }) =>
    request<User>("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  listUsers: () => request<User[]>("/api/auth/users"),
  updateUserAdmin: (
    userId: number,
    payload: { role?: UserRole; is_active?: boolean; department?: string }
  ) =>
    request<User>(`/api/auth/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Dashboard
  getDashboardSummary: () => request<DashboardSummary>("/api/dashboard/summary"),

  // Live Monitoring & IoT
  getLiveMonitoring: (limit = 20) =>
    request<LiveMonitoringStatus>(`/api/sensors/live?limit=${limit}`),
  stepSimulation: (rainfall_intensity_mm_hr?: number, consumption_lpm?: number) =>
    request<{ status: string; source_mode: string }>("/api/sensors/simulate", {
      method: "POST",
      body: JSON.stringify(
        rainfall_intensity_mm_hr !== undefined
          ? { rainfall_intensity_mm_hr, consumption_lpm: consumption_lpm ?? 4.2 }
          : {}
      ),
    }),
  switchMode: (mode: ActiveMode) =>
    request<LiveMonitoringStatus>("/api/sensors/mode", {
      method: "POST",
      body: JSON.stringify({ mode }),
    }),
  ingestTestIoT: (
    iotApiKey: string,
    payload: {
      device_id: string;
      ultrasonic_distance_cm: number;
      flow_rate_lpm: number;
      rainfall_mm: number;
      rain_detected: boolean;
      consumption_lpm: number;
      temperature_c: number;
    }
  ) =>
    request<{ status: string }>("/api/sensors/ingest", {
      method: "POST",
      headers: { "X-IoT-API-Key": iotApiKey },
      body: JSON.stringify(payload),
    }),

  // Calculator
  computeCalculator: (payload: {
    roof_area_sqm: number;
    rainfall_mm: number;
    runoff_coefficient: number;
    tank_capacity_liters: number;
    current_tank_liters: number;
    water_tariff_per_1000l: number;
  }) =>
    request<CalculatorResult>("/api/calculator/compute", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getCalculatorPresets: () =>
    request<{
      roof_materials: Array<{
        id: string;
        name: string;
        coefficient: number;
        efficiency_label: string;
        description: string;
      }>;
      tank_capacities: number[];
      climate_presets: Array<{ label: string; rainfall_mm: number }>;
    }>("/api/calculator/presets"),

  // AI Prediction
  getAiPredict: (horizonDays = 14) =>
    request<AiPredictionResponse>(`/api/ai/predict?horizon_days=${horizonDays}`),
  getAiAnomalies: () =>
    request<{
      anomalies: AnomalyItem[];
      baseline_consumption_liters: number;
      mean_consumption_liters: number;
      samples_analyzed: number;
    }>("/api/ai/anomalies"),
  getAiRecommendations: () =>
    request<{ recommendations: RecommendationItem[] }>("/api/ai/recommendations"),

  // History CRUD
  getHistory: (startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return request<{ records: DailyWaterRecord[] }>(`/api/history${qs}`);
  },
  createHistoryRecord: (payload: {
    record_date: string;
    rainfall_mm: number;
    harvested_liters: number;
    consumed_liters: number;
    overflow_liters: number;
    avg_tank_level_liters: number;
    notes: string;
  }) =>
    request<DailyWaterRecord>("/api/history", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteHistoryRecord: (id: number) =>
    request<void>(`/api/history/${id}`, { method: "DELETE" }),

  // Alerts
  getAlerts: (status?: string, severity?: string) => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (severity) params.set("severity", severity);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return request<{ alerts: AlertItem[] }>(`/api/alerts${qs}`);
  },
  evaluateAlerts: () =>
    request<{ alerts: AlertItem[] }>("/api/alerts/evaluate", { method: "POST" }),
  acknowledgeAlert: (id: number) =>
    request<AlertItem>(`/api/alerts/${id}/acknowledge`, { method: "PATCH" }),
  resolveAlert: (id: number) =>
    request<AlertItem>(`/api/alerts/${id}/resolve`, { method: "PATCH" }),

  // Reports & Exports
  getReportSummary: (period: "daily" | "weekly" | "monthly") =>
    request<ReportSummary>(`/api/reports/summary?period=${period}`),
  downloadReportBlob: async (period: "daily" | "weekly" | "monthly", format: "csv" | "pdf") => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE_URL}/api/reports/export/${format}?period=${period}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error(`Failed to export ${format.toUpperCase()} report.`);
    }
    return res.blob();
  },

  // Settings
  getSettings: () => request<SystemSettings>("/api/settings"),
  updateSettings: (payload: Partial<SystemSettings>) =>
    request<SystemSettings>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  rotateIotKey: () =>
    request<SystemSettings>("/api/settings/rotate-iot-key", { method: "POST" }),
};
