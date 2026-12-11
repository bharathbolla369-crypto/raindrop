import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Cpu,
  Droplets,
  Gauge,
  Play,
  Radio,
  RefreshCw,
  Send,
  Thermometer,
  Waves,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import { RainIndicator } from "../components/RainIndicator";
import { TankVisualizer } from "../components/TankVisualizer";
import { useAuth } from "../context/AuthContext";
import type { ActiveMode, LiveMonitoringStatus } from "../types";

export function LiveMonitoringPage() {
  const { user } = useAuth();
  const canSwitchMode = user?.role === "administrator" || user?.role === "faculty";

  const [status, setStatus] = useState<LiveMonitoringStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Simulation controls
  const [simRainIntensity, setSimRainIntensity] = useState(14);
  const [simConsumptionLpm, setSimConsumptionLpm] = useState(4.2);
  const [autoSim, setAutoSim] = useState(true);

  // ESP32 live ingest test bench
  const [iotKey, setIotKey] = useState("raindrop-esp32-dev-key-2026");
  const [testDistCm, setTestDistCm] = useState(45);
  const [testFlowLpm, setTestFlowLpm] = useState(12.4);
  const [testRainMm, setTestRainMm] = useState(4.8);
  const [iotFeedback, setIotFeedback] = useState<string | null>(null);

  const fetchLive = useCallback(async () => {
    try {
      const res = await api.getLiveMonitoring(24);
      setStatus(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch monitoring data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLive();
    const poll = setInterval(() => {
      void fetchLive();
    }, 5000);
    return () => clearInterval(poll);
  }, [fetchLive]);

  // Automatic simulation tick when Simulation Mode + Auto-Step enabled
  useEffect(() => {
    if (!autoSim || status?.active_mode !== "simulation") return;
    const timer = setInterval(async () => {
      try {
        await api.stepSimulation(simRainIntensity, simConsumptionLpm);
        await fetchLive();
      } catch {
        // Ignore transient errors
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [autoSim, status?.active_mode, simRainIntensity, simConsumptionLpm, fetchLive]);

  const handleModeSwitch = async (target: ActiveMode) => {
    try {
      const updated = await api.switchMode(target);
      setStatus(updated);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to switch mode.");
    }
  };

  const handleManualSimStep = async () => {
    try {
      await api.stepSimulation(simRainIntensity, simConsumptionLpm);
      await fetchLive();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation step failed.");
    }
  };

  const handleSendEsp32Packet = async (e: React.FormEvent) => {
    e.preventDefault();
    setIotFeedback(null);
    try {
      await api.ingestTestIoT(iotKey, {
        device_id: "ESP32-CAMPUS-DEMO-01",
        ultrasonic_distance_cm: testDistCm,
        flow_rate_lpm: testFlowLpm,
        rainfall_mm: testRainMm,
        rain_detected: testRainMm > 0,
        consumption_lpm: 3.5,
        temperature_c: 25.8,
      });
      setIotFeedback("ESP32 packet accepted and stored as real Live IoT telemetry.");
      await fetchLive();
    } catch (err) {
      setIotFeedback(err instanceof Error ? err.message : "Ingest rejected.");
    }
  };

  if (loading || !status) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading sensor stream...</div>;
  }

  const latest = status.latest_reading;
  const chartData = status.recent_readings.map((r) => ({
    time: new Date(r.recorded_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    tank_liters: r.tank_level_liters,
    flow_lpm: r.flow_rate_lpm,
    consumption_lpm: r.consumption_lpm,
  }));

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Live Water Monitoring</h1>
          <p className="text-sm text-slate-500">
            Real-time ultrasonic tank level, flow rate, and rainfall telemetry
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-200/80 p-1">
            <button
              type="button"
              disabled={!canSwitchMode}
              onClick={() => handleModeSwitch("simulation")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                status.active_mode === "simulation"
                  ? "bg-amber-500 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              } disabled:opacity-60`}
            >
              1. Simulation Mode
            </button>
            <button
              type="button"
              disabled={!canSwitchMode}
              onClick={() => handleModeSwitch("live")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                status.active_mode === "live"
                  ? "bg-leaf-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              } disabled:opacity-60`}
            >
              2. Live IoT Mode
            </button>
          </div>
          <button
            onClick={fetchLive}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Poll Now
          </button>
        </div>
      </div>

      {/* Explicit Provenance Banner */}
      <div
        className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          status.active_mode === "simulation"
            ? "bg-amber-50 border-amber-200 text-amber-900"
            : status.hardware_connected
            ? "bg-leaf-50 border-leaf-200 text-leaf-900"
            : "bg-rose-50 border-rose-200 text-rose-900"
        }`}
      >
        <div className="flex items-center gap-3">
          {status.active_mode === "simulation" ? (
            <Radio className="w-5 h-5 text-amber-600 shrink-0" />
          ) : status.hardware_connected ? (
            <Wifi className="w-5 h-5 text-leaf-600 shrink-0" />
          ) : (
            <WifiOff className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <div>
            <p className="text-sm font-bold">
              {status.active_mode === "simulation"
                ? "SIMULATED TELEMETRY ACTIVE (Not Physical Hardware)"
                : status.hardware_connected
                ? "LIVE HARDWARE CONNECTED — Receiving Real ESP32 Telemetry"
                : "HARDWARE DISCONNECTED — Waiting for Physical ESP32 Sensor Data"}
            </p>
            <p className="text-xs opacity-90">{status.status_note}</p>
          </div>
        </div>
        <div className="text-xs font-semibold shrink-0">
          Last HW Update:{" "}
          {status.last_hardware_update
            ? new Date(status.last_hardware_update).toLocaleTimeString()
            : "Never"}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Telemetry Cards + Tank */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4">
          <TankVisualizer
            currentLiters={latest?.tank_level_liters ?? 0}
            capacityLiters={status.tank_capacity_liters}
            percentage={latest?.tank_capacity_pct ?? 0}
            isSimulated={latest ? latest.is_simulated : status.active_mode === "simulation"}
            label={latest?.device_id || "Awaiting Sensor"}
          />
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">
                <Waves className="w-4 h-4 text-rain-600" /> Incoming Water Flow
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {latest ? `${latest.flow_rate_lpm.toFixed(2)} L/min` : "--"}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Outflow / Consumption: {latest ? `${latest.consumption_lpm.toFixed(2)} L/min` : "--"}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">
                <Gauge className="w-4 h-4 text-leaf-600" /> Ultrasonic Distance
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {latest?.ultrasonic_distance_cm !== null && latest?.ultrasonic_distance_cm !== undefined
                  ? `${latest.ultrasonic_distance_cm.toFixed(1)} cm`
                  : "--"}
              </p>
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                <Thermometer className="w-3.5 h-3.5" /> Temp:{" "}
                {latest?.temperature_c !== null && latest?.temperature_c !== undefined
                  ? `${latest.temperature_c.toFixed(1)} °C`
                  : "--"}
              </p>
            </div>
          </div>

          <RainIndicator
            rainfallMm={latest?.rainfall_mm ?? 0}
            isRaining={latest?.rain_detected ?? false}
            label={
              latest
                ? `${latest.is_simulated ? "Simulated" : "Live ESP32"} Rain Gauge • Updated ${new Date(
                    latest.recorded_at
                  ).toLocaleTimeString()}`
                : "No Sensor Reading Available"
            }
          />

          {/* Mode-Specific Controls */}
          {status.active_mode === "simulation" ? (
            <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-amber-600" /> Classroom Simulation Generator
                </h3>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSim}
                    onChange={(e) => setAutoSim(e.target.checked)}
                    className="accent-rain-600"
                  />
                  Auto-Generate (8s)
                </label>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                    <span>Simulated Rain Intensity</span>
                    <span className="font-bold text-rain-700">{simRainIntensity} mm/hr</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    step={2}
                    value={simRainIntensity}
                    onChange={(e) => setSimRainIntensity(Number(e.target.value))}
                    className="w-full accent-rain-600"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                    <span>Campus Draw Rate</span>
                    <span className="font-bold text-leaf-700">{simConsumptionLpm} L/min</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    step={0.5}
                    value={simConsumptionLpm}
                    onChange={(e) => setSimConsumptionLpm(Number(e.target.value))}
                    className="w-full accent-leaf-600"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleManualSimStep}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rain-600 hover:bg-rain-700 text-white text-xs font-semibold transition"
              >
                <Play className="w-3.5 h-3.5" /> Step Simulation Now
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSendEsp32Packet}
              className="bg-white rounded-2xl border border-leaf-200 p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-leaf-600" /> ESP32 HTTP Ingest Verification Bench
                </h3>
                <span className="text-[11px] font-mono text-slate-500">
                  POST /api/sensors/ingest
                </span>
              </div>
              <div className="grid sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    X-IoT-API-Key
                  </label>
                  <input
                    type="text"
                    value={iotKey}
                    onChange={(e) => setIotKey(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Ultrasonic (cm)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={250}
                    value={testDistCm}
                    onChange={(e) => setTestDistCm(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Flow (L/min)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={testFlowLpm}
                    onChange={(e) => setTestFlowLpm(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Rain (mm)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={testRainMm}
                    onChange={(e) => setTestRainMm(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-leaf-600 hover:bg-leaf-700 text-white text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" /> Send Hardware Payload
                </button>
                {iotFeedback && (
                  <span className="text-xs font-semibold text-rain-700">{iotFeedback}</span>
                )}
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Live Telemetry Trend Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Droplets className="w-4 h-4 text-rain-600" />
              {status.active_mode === "simulation"
                ? "Simulated Telemetry Stream"
                : "Live ESP32 Telemetry Stream"}
            </h2>
            <p className="text-xs text-slate-500">Tank volume (L) and inflow/outflow rates (L/min)</p>
          </div>
        </div>
        {chartData.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            No readings recorded for this mode yet.
          </p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="tank_liters"
                  name="Tank Level (L)"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="flow_lpm"
                  name="Inflow (L/min)"
                  stroke="#059669"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="consumption_lpm"
                  name="Outflow (L/min)"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
