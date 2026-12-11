import { useEffect, useState } from "react";
import {
  AlertOctagon,
  BrainCircuit,
  Calendar,
  Info,
  Lightbulb,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import type { AiPredictionResponse, AnomalyItem, RecommendationItem } from "../types";

export function AiPredictionPage() {
  const [horizon, setHorizon] = useState(14);
  const [prediction, setPrediction] = useState<AiPredictionResponse | null>(null);
  const [anomalies, setAnomalies] = useState<AnomalyItem[]>([]);
  const [baselineMedian, setBaselineMedian] = useState(0);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadAi = async () => {
      setLoading(true);
      setError(null);
      try {
        const [predRes, anomRes, recRes] = await Promise.all([
          api.getAiPredict(horizon),
          api.getAiAnomalies(),
          api.getAiRecommendations(),
        ]);
        if (mounted) {
          setPrediction(predRes);
          setAnomalies(anomRes.anomalies);
          setBaselineMedian(anomRes.baseline_consumption_liters);
          setRecommendations(recRes.recommendations);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Failed to load AI forecasts.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void loadAi();
    return () => {
      mounted = false;
    };
  }, [horizon]);

  if (loading || !prediction) {
    return <div className="py-16 text-center text-sm text-slate-500">Training forecasting model on campus history...</div>;
  }

  if (error) {
    return <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <BrainCircuit className="w-6 h-6 text-rain-600" /> AI Water &amp; Rainfall Prediction
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Model: {prediction.model_type} • Trained on {prediction.training_samples} historical days
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/80 p-1 self-start">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              onClick={() => setHorizon(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                horizon === d ? "bg-rain-600 text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {d}-Day Horizon
            </button>
          ))}
        </div>
      </div>

      {/* Explicit ML Disclaimer */}
      <div className="rounded-2xl bg-rain-50 border border-rain-200 p-4 flex items-start gap-3 text-rain-900">
        <Info className="w-5 h-5 text-rain-600 shrink-0 mt-0.5" />
        <div className="text-xs">
          <p className="font-bold">AI Forecast Output — Not Live Sensor Measurements</p>
          <p className="mt-0.5 text-rain-800">{prediction.disclaimer}</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">7-Day Predicted Harvest</p>
          <p className="text-2xl font-extrabold text-rain-700 mt-1">
            {prediction.weekly_summary.predicted_harvest_liters.toLocaleString()} L
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Est. rainfall: {prediction.weekly_summary.predicted_rainfall_mm} mm
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">7-Day Predicted Demand</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">
            {prediction.weekly_summary.predicted_demand_liters.toLocaleString()} L
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Net balance: {prediction.weekly_summary.net_balance_liters.toLocaleString()} L
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">30-Day Harvest Outlook</p>
          <p className="text-2xl font-extrabold text-leaf-700 mt-1">
            {prediction.monthly_projection.predicted_harvest_liters.toLocaleString()} L
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Est. savings: ${prediction.monthly_projection.estimated_cost_savings.toFixed(2)}/mo
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">Shortage Risk</p>
          <p
            className={`text-2xl font-extrabold mt-1 capitalize ${
              prediction.shortage_risk.risk_level === "high"
                ? "text-rose-600"
                : prediction.shortage_risk.risk_level === "moderate"
                ? "text-amber-600"
                : "text-leaf-600"
            }`}
          >
            {prediction.shortage_risk.risk_level}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {prediction.shortage_risk.shortage_dates.length} low-reserve day(s) projected
          </p>
        </div>
      </div>

      {/* Forecast Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-rain-600" /> Forecasted Harvest vs Water Demand
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Projected daily collection and campus demand ({horizon} days)
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={prediction.forecast}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tickFormatter={(v: string) => v.slice(5)} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="predicted_harvest_liters" name="Predicted Harvest (L)" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="predicted_demand_liters" name="Predicted Demand (L)" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-leaf-600" /> Projected Tank Trajectory &amp; Rainfall
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Estimated storage reserve (L) &amp; rainfall uncertainty (RMSE ±{prediction.rain_rmse_mm} mm)
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={prediction.forecast}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tickFormatter={(v: string) => v.slice(5)} tick={{ fontSize: 10 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="projected_tank_liters"
                  name="Projected Tank (L)"
                  stroke="#0284c7"
                  fill="#e0f2fe"
                  strokeWidth={2.5}
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="predicted_rainfall_mm"
                  name="Predicted Rain (mm)"
                  stroke="#10b981"
                  fill="#d1fae5"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recommendations + Anomalies */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-500" /> Smart Conservation Recommendations
          </h2>
          <div className="space-y-3">
            {recommendations.map((rec) => (
              <div key={rec.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{rec.title}</span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      rec.priority === "high"
                        ? "bg-rose-100 text-rose-700"
                        : rec.priority === "medium"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-leaf-100 text-leaf-700"
                    }`}
                  >
                    {rec.priority} priority
                  </span>
                </div>
                <p className="text-xs text-slate-600">{rec.detail}</p>
                <p className="text-[11px] font-semibold text-leaf-700">Impact: {rec.estimated_impact}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" /> Anomaly Detection (MAD / Z-Score)
            </h2>
            <span className="text-[11px] text-slate-500">
              Median: {baselineMedian.toLocaleString()} L/day
            </span>
          </div>
          {anomalies.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No statistical anomalies detected in recent campus consumption.
            </p>
          ) : (
            <div className="space-y-2.5">
              {anomalies.map((a, i) => (
                <div key={`${a.date}-${i}`} className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <AlertOctagon className="w-3.5 h-3.5 text-rose-600" /> {a.date}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-rose-700">
                      z = {a.z_score}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{a.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
