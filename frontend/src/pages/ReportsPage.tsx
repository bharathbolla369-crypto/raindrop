import { useEffect, useState } from "react";
import { Download, FileBarChart2, FileSpreadsheet, FileText } from "lucide-react";
import { api } from "../api/client";
import type { ReportSummary } from "../types";

export function ReportsPage() {
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<"csv" | "pdf" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadSummary = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getReportSummary(period);
        if (mounted) setSummary(res);
      } catch (err) {
        if (mounted) setError(err instanceof Error ? err.message : "Failed to load report.");
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void loadSummary();
    return () => {
      mounted = false;
    };
  }, [period]);

  const handleExport = async (format: "csv" | "pdf") => {
    setDownloading(format);
    setError(null);
    try {
      const blob = await api.downloadReportBlob(period, format);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `raindrop_${period}_report.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <FileBarChart2 className="w-6 h-6 text-rain-600" /> Water Conservation Reports
          </h1>
          <p className="text-sm text-slate-500">
            Daily, weekly, and monthly rainwater harvesting summaries with PDF &amp; CSV exports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-200/80 p-1">
            {(["daily", "weekly", "monthly"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition ${
                  period === p ? "bg-rain-600 text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            onClick={() => handleExport("csv")}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4 text-leaf-600" />
            {downloading === "csv" ? "Exporting..." : "Export CSV"}
          </button>

          <button
            onClick={() => handleExport("pdf")}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-leaf-600 hover:bg-leaf-700 text-white text-xs font-semibold shadow-sm"
          >
            <FileText className="w-4 h-4" />
            {downloading === "pdf" ? "Generating PDF..." : "Download PDF"}
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {error}
        </div>
      )}

      {loading || !summary ? (
        <div className="py-12 text-center text-sm text-slate-500">Aggregating report metrics...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Total Rainfall</p>
              <p className="text-lg font-extrabold text-rain-700 mt-1">
                {summary.totals.total_rainfall_mm.toFixed(1)} mm
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Harvested</p>
              <p className="text-lg font-extrabold text-slate-900 mt-1">
                {summary.totals.total_harvested_liters.toLocaleString()} L
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Consumed</p>
              <p className="text-lg font-extrabold text-slate-900 mt-1">
                {summary.totals.total_consumed_liters.toLocaleString()} L
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Water Saved</p>
              <p className="text-lg font-extrabold text-leaf-700 mt-1">
                {summary.totals.total_water_saved_liters.toLocaleString()} L
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Overflow Loss</p>
              <p className="text-lg font-extrabold text-amber-700 mt-1">
                {summary.totals.total_overflow_liters.toLocaleString()} L
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Utility Saved</p>
              <p className="text-lg font-extrabold text-leaf-700 mt-1">
                ${summary.totals.total_cost_savings.toFixed(2)}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <th className="py-3 px-4">Period</th>
                    <th className="py-3 px-4">Days</th>
                    <th className="py-3 px-4">Rainfall</th>
                    <th className="py-3 px-4">Harvested</th>
                    <th className="py-3 px-4">Consumed</th>
                    <th className="py-3 px-4">Overflow</th>
                    <th className="py-3 px-4">Water Saved</th>
                    <th className="py-3 px-4">Bill Savings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.rows.map((row) => (
                    <tr key={row.period} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-900">{row.period}</td>
                      <td className="py-3 px-4 text-slate-600">{row.days_count}</td>
                      <td className="py-3 px-4 text-rain-700 font-medium">{row.rainfall_mm.toFixed(1)} mm</td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{row.harvested_liters.toLocaleString()} L</td>
                      <td className="py-3 px-4 text-slate-700">{row.consumed_liters.toLocaleString()} L</td>
                      <td className="py-3 px-4 text-amber-700">{row.overflow_liters.toLocaleString()} L</td>
                      <td className="py-3 px-4 font-semibold text-leaf-700">{row.water_saved_liters.toLocaleString()} L</td>
                      <td className="py-3 px-4 font-semibold text-leaf-700">${row.estimated_cost_savings.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
