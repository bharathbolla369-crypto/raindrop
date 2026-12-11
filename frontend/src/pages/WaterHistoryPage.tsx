import React, { useEffect, useState } from "react";
import { History, Plus, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { DailyWaterRecord } from "../types";

export function WaterHistoryPage() {
  const { user } = useAuth();
  const canEdit = user?.role === "administrator" || user?.role === "faculty";
  const canDelete = user?.role === "administrator";

  const [records, setRecords] = useState<DailyWaterRecord[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add record form
  const [showAdd, setShowAdd] = useState(false);
  const [recDate, setRecDate] = useState(new Date().toISOString().slice(0, 10));
  const [rainMm, setRainMm] = useState(18);
  const [harvestedL, setHarvestedL] = useState(5184);
  const [consumedL, setConsumedL] = useState(1050);
  const [overflowL, setOverflowL] = useState(0);
  const [notes, setNotes] = useState("Manual campus inspection log");

  const loadHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getHistory(startDate || undefined, endDate || undefined);
      setRecords(res.records);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load water history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [startDate, endDate]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createHistoryRecord({
        record_date: recDate,
        rainfall_mm: rainMm,
        harvested_liters: harvestedL,
        consumed_liters: consumedL,
        overflow_liters: overflowL,
        avg_tank_level_liters: 6500,
        notes,
      });
      setShowAdd(false);
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add record.");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteHistoryRecord(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete record.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <History className="w-6 h-6 text-rain-600" /> Water &amp; Rainfall History
          </h1>
          <p className="text-sm text-slate-500">
            Daily campus rainwater harvesting, demand, overflow, and savings ledger
          </p>
        </div>

        {canEdit && (
          <button
            onClick={() => setShowAdd((s) => !s)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rain-600 hover:bg-rain-700 text-white text-xs font-semibold self-start"
          >
            <Plus className="w-4 h-4" /> {showAdd ? "Cancel" : "Log Daily Record"}
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {error}
        </div>
      )}

      {showAdd && canEdit && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-2xl border border-rain-200 p-5 shadow-sm grid sm:grid-cols-3 gap-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
            <input
              type="date"
              required
              value={recDate}
              onChange={(e) => setRecDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Rainfall (mm)</label>
            <input
              type="number"
              min={0}
              step={0.1}
              required
              value={rainMm}
              onChange={(e) => setRainMm(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Harvested (L)</label>
            <input
              type="number"
              min={0}
              required
              value={harvestedL}
              onChange={(e) => setHarvestedL(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Consumed (L)</label>
            <input
              type="number"
              min={0}
              required
              value={consumedL}
              onChange={(e) => setConsumedL(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Overflow (L)</label>
            <input
              type="number"
              min={0}
              required
              value={overflowL}
              onChange={(e) => setOverflowL(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-leaf-600 hover:bg-leaf-700 text-white text-xs font-bold"
            >
              Save Record to Database
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">From:</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">To:</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        {(startDate || endDate) && (
          <button
            onClick={() => {
              setStartDate("");
              setEndDate("");
            }}
            className="text-xs font-semibold text-rain-600 hover:underline"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Rainfall</th>
                <th className="py-3 px-4">Harvested</th>
                <th className="py-3 px-4">Consumed</th>
                <th className="py-3 px-4">Overflow</th>
                <th className="py-3 px-4">Saved</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Notes</th>
                {canDelete && <th className="py-3 px-4 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    Loading records...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    No records match the selected date range.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-900">{r.record_date}</td>
                    <td className="py-3 px-4 text-rain-700 font-medium">{r.rainfall_mm.toFixed(1)} mm</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{r.harvested_liters.toLocaleString()} L</td>
                    <td className="py-3 px-4 text-slate-700">{r.consumed_liters.toLocaleString()} L</td>
                    <td className="py-3 px-4 text-amber-700">{r.overflow_liters.toLocaleString()} L</td>
                    <td className="py-3 px-4 font-semibold text-leaf-700">{r.water_saved_liters.toLocaleString()} L</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                        {r.data_source}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 max-w-[200px] truncate">{r.notes}</td>
                    {canDelete && (
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDelete(r.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
