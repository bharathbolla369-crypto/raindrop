import { useEffect, useState } from "react";
import { Bell, Check, CheckCircle2, RefreshCw } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { AlertItem } from "../types";

export function AlertsPage() {
  const { user } = useAuth();
  const canResolve = user?.role === "administrator" || user?.role === "faculty";

  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [severityFilter, setSeverityFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAlerts = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAlerts(statusFilter || undefined, severityFilter || undefined);
      setAlerts(res.alerts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load alerts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAlerts();
  }, [statusFilter, severityFilter]);

  const handleEvaluate = async () => {
    try {
      await api.evaluateAlerts();
      await loadAlerts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rule evaluation failed.");
    }
  };

  const handleAcknowledge = async (id: number) => {
    try {
      const updated = await api.acknowledgeAlert(id);
      setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to acknowledge alert.");
    }
  };

  const handleResolve = async (id: number) => {
    try {
      const updated = await api.resolveAlert(id);
      setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to resolve alert.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Bell className="w-6 h-6 text-rain-600" /> Smart Alert System
          </h1>
          <p className="text-sm text-slate-500">
            Overflow, low reserve, consumption anomalies, sensor disconnections, and maintenance reminders
          </p>
        </div>

        <button
          onClick={handleEvaluate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Re-Evaluate Rules
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
        >
          <option value="">All Severities</option>
          <option value="critical">Critical</option>
          <option value="warning">Warning</option>
          <option value="info">Info</option>
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading alerts...</div>
      ) : alerts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No alerts match the current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                      alert.severity === "critical"
                        ? "bg-rose-100 text-rose-700"
                        : alert.severity === "warning"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rain-100 text-rain-700"
                    }`}
                  >
                    {alert.severity}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                      alert.status === "resolved"
                        ? "bg-leaf-100 text-leaf-700"
                        : alert.status === "acknowledged"
                        ? "bg-slate-200 text-slate-700"
                        : "bg-rose-50 text-rose-600 border border-rose-200"
                    }`}
                  >
                    {alert.status}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {alert.source_mode} • {new Date(alert.created_at).toLocaleString()}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{alert.title}</h3>
                <p className="text-xs text-slate-600">{alert.message}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {alert.status === "active" && (
                  <button
                    onClick={() => handleAcknowledge(alert.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                  >
                    <Check className="w-3.5 h-3.5" /> Acknowledge
                  </button>
                )}
                {canResolve && alert.status !== "resolved" && (
                  <button
                    onClick={() => handleResolve(alert.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-leaf-600 hover:bg-leaf-700 text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
