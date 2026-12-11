import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CloudRain,
  DollarSign,
  Droplets,
  Gauge,
  Leaf,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import { StatCard } from "../components/StatCard";
import { TankVisualizer } from "../components/TankVisualizer";
import type { DashboardSummary } from "../types";

export function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setError(null);
    try {
      const res = await api.getDashboardSummary();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
    const timer = setInterval(loadDashboard, 20000);
    return () => clearInterval(timer);
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center text-sm text-slate-500">
        Loading RainDrop dashboard telemetry...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
        {error || "Unable to load dashboard."}
      </div>
    );
  }

  const { kpis, charts } = data;
  const TANK_COLORS = ["#0284c7", "#e2e8f0"];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{data.campus_name}</h1>
          <p className="text-sm text-slate-500">
            Smart Rainwater Harvesting Overview •{" "}
            <span className="font-semibold text-rain-700">
              {data.active_mode === "simulation"
                ? "Simulation Mode (Classroom/Demo)"
                : data.hardware_connected
                ? "Live ESP32 Hardware Connected"
                : "Live IoT Mode (Awaiting ESP32 Packet)"}
            </span>
          </p>
        </div>
        <button
          onClick={loadDashboard}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Data
        </button>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Current Tank Level"
          value={`${kpis.current_tank_liters.toLocaleString()} L`}
          subtitle={`${kpis.current_tank_pct}% of ${kpis.tank_capacity_liters.toLocaleString()} L`}
          icon={<Droplets className="w-5 h-5" />}
          accent="blue"
        />
        <StatCard
          title="Total Water Collected"
          value={`${kpis.total_water_collected_liters.toLocaleString()} L`}
          subtitle="60-day cumulative harvest"
          icon={<CloudRain className="w-5 h-5" />}
          accent="blue"
        />
        <StatCard
          title="Daily Rainfall"
          value={`${kpis.daily_rainfall_mm.toFixed(1)} mm`}
          subtitle="Latest recorded precipitation"
          icon={<CloudRain className="w-5 h-5" />}
          accent="slate"
        />
        <StatCard
          title="Water Consumption"
          value={`${kpis.today_consumption_liters.toLocaleString()} L`}
          subtitle={`60d total: ${kpis.total_consumption_liters.toLocaleString()} L`}
          icon={<TrendingDown className="w-5 h-5" />}
          accent="amber"
        />
        <StatCard
          title="Available Capacity"
          value={`${kpis.available_capacity_liters.toLocaleString()} L`}
          subtitle="Remaining tank headroom"
          icon={<Gauge className="w-5 h-5" />}
          accent="green"
        />
        <StatCard
          title="Water Saved"
          value={`${kpis.water_saved_liters.toLocaleString()} L`}
          subtitle={`Est. $${kpis.estimated_cost_savings.toFixed(2)} utility offset`}
          icon={<Leaf className="w-5 h-5" />}
          accent="green"
        />
        <StatCard
          title="Overflow Alerts"
          value={`${kpis.overflow_alerts_count}`}
          subtitle={`${kpis.active_alerts_count} total active alert(s)`}
          icon={<AlertTriangle className="w-5 h-5" />}
          accent={kpis.overflow_alerts_count > 0 ? "rose" : "slate"}
        />
        <StatCard
          title="System Status"
          value={kpis.system_status}
          subtitle={
            data.active_mode === "live" && !data.hardware_connected
              ? "ESP32 offline / standby"
              : "All modules active"
          }
          icon={<ShieldCheck className="w-5 h-5" />}
          accent={kpis.system_status === "Attention Required" ? "rose" : "green"}
        />
      </div>

      {/* Tank Visualizer + Daily Rainfall Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4">
          <TankVisualizer
            currentLiters={kpis.current_tank_liters}
            capacityLiters={kpis.tank_capacity_liters}
            percentage={kpis.current_tank_pct}
            isSimulated={data.active_mode === "simulation"}
          />
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Daily Rainfall &amp; Harvest (14 Days)</h2>
              <p className="text-xs text-slate-500">Precipitation (mm) vs captured volume (L)</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.daily_rainfall}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="rainfall_mm"
                  name="Rainfall (mm)"
                  stroke="#0284c7"
                  fill="#bae6fd"
                  strokeWidth={2}
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="harvested_liters"
                  name="Harvested (L)"
                  stroke="#059669"
                  fill="#d1fae5"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Weekly Collection + Monthly Consumption */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-1">Weekly Water Collection</h2>
          <p className="text-xs text-slate-500 mb-4">Harvested volume vs overflow by week</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.weekly_collection}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="collected_liters" name="Collected (L)" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                <Bar dataKey="overflow_liters" name="Overflow (L)" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-1">Monthly Water Consumption</h2>
          <p className="text-xs text-slate-500 mb-4">Campus demand vs harvested rainwater</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthly_consumption}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="harvested_liters" name="Harvested (L)" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="consumed_liters" name="Consumed (L)" fill="#0369a1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tank Capacity Pie + Water Savings Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-1">Tank Capacity Split</h2>
          <p className="text-xs text-slate-500 mb-2">Stored volume vs free headroom</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.tank_capacity}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {charts.tank_capacity.map((entry, idx) => (
                    <Cell key={entry.name} fill={TANK_COLORS[idx % TANK_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => `${val.toLocaleString()} L`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Water Savings Analysis</h2>
              <p className="text-xs text-slate-500">Monthly potable water conserved (L) &amp; bill savings ($)</p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-leaf-700 bg-leaf-50 px-3 py-1 rounded-full border border-leaf-200">
              <DollarSign className="w-3.5 h-3.5" /> ${kpis.estimated_cost_savings.toFixed(2)} Saved
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.water_savings}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="saved_liters"
                  name="Water Saved (L)"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Active Alerts Preview */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-900">Recent Smart Alerts</h2>
          <Link to="/alerts" className="text-xs font-semibold text-rain-600 hover:underline">
            View all alerts →
          </Link>
        </div>
        {data.active_alerts.length === 0 ? (
          <p className="text-xs text-slate-500">No active alerts. All parameters within thresholds.</p>
        ) : (
          <div className="space-y-2">
            {data.active_alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/70"
              >
                <div>
                  <span
                    className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full mr-2 ${
                      alert.severity === "critical"
                        ? "bg-rose-100 text-rose-700"
                        : alert.severity === "warning"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rain-100 text-rain-700"
                    }`}
                  >
                    {alert.severity}
                  </span>
                  <span className="text-sm font-semibold text-slate-800">{alert.title}</span>
                  <p className="text-xs text-slate-600 mt-0.5">{alert.message}</p>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {new Date(alert.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
