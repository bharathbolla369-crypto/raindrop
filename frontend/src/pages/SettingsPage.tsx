import React, { useEffect, useState } from "react";
import { Copy, KeyRound, Save, Settings as SettingsIcon, Shield, UserCheck } from "lucide-react";
import { api, API_BASE_URL } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { SystemSettings, User, UserRole } from "../types";

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const isAdmin = user?.role === "administrator";
  const canEditSystem = user?.role === "administrator" || user?.role === "faculty";

  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [department, setDepartment] = useState(user?.department || "");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const s = await api.getSettings();
        setSettings(s);
        if (isAdmin) {
          const u = await api.listUsers();
          setUsers(u);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load settings.");
      }
    };
    void load();
  }, [isAdmin]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setError(null);
    try {
      await api.updateProfile({ full_name: fullName, department });
      await refreshUser();
      setFeedback("Profile updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Profile update failed.");
    }
  };

  const handleSaveSystem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setFeedback(null);
    setError(null);
    try {
      const updated = await api.updateSettings({
        campus_name: settings.campus_name,
        roof_area_sqm: settings.roof_area_sqm,
        runoff_coefficient: settings.runoff_coefficient,
        tank_capacity_liters: settings.tank_capacity_liters,
        tank_height_cm: settings.tank_height_cm,
        water_tariff_per_1000l: settings.water_tariff_per_1000l,
        almost_full_threshold_pct: settings.almost_full_threshold_pct,
        low_level_threshold_pct: settings.low_level_threshold_pct,
        overflow_threshold_pct: settings.overflow_threshold_pct,
        sensor_timeout_seconds: settings.sensor_timeout_seconds,
        maintenance_interval_days: settings.maintenance_interval_days,
        last_maintenance_date: settings.last_maintenance_date,
      });
      setSettings(updated);
      setFeedback("System parameters saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save system settings.");
    }
  };

  const handleRotateKey = async () => {
    try {
      const updated = await api.rotateIotKey();
      setSettings(updated);
      setFeedback("IoT API key rotated. Update your ESP32 firmware config.h.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Key rotation failed.");
    }
  };

  const handleUserRoleChange = async (userId: number, role: UserRole) => {
    try {
      const updated = await api.updateUserAdmin(userId, { role });
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user role.");
    }
  };

  const handleToggleUserActive = async (target: User) => {
    try {
      const updated = await api.updateUserAdmin(target.id, { is_active: !target.is_active });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update account status.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-rain-600" /> System &amp; Account Settings
        </h1>
        <p className="text-sm text-slate-500">
          Manage profile details, tank/catchment calibration, alert thresholds, and user roles
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-leaf-50 border border-leaf-200 text-leaf-800 text-xs font-semibold">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* User Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
      >
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-rain-600" /> My Profile ({user?.role})
        </h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Department</label>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
            <input
              type="text"
              disabled
              value={user?.email || ""}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 text-slate-500"
            />
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rain-600 hover:bg-rain-700 text-white text-xs font-semibold"
        >
          <Save className="w-3.5 h-3.5" /> Update Profile
        </button>
      </form>

      {/* System Hardware & Catchment Config */}
      {settings && (
        <form
          onSubmit={handleSaveSystem}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Campus Catchment, Tank &amp; Alert Calibration
            </h2>
            {!canEditSystem && (
              <span className="text-[11px] font-semibold text-slate-500">
                Read-only (Administrator / Faculty required to edit)
              </span>
            )}
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Campus / Site Name</label>
              <input
                type="text"
                disabled={!canEditSystem}
                value={settings.campus_name}
                onChange={(e) => setSettings({ ...settings, campus_name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Roof Area (m²)</label>
              <input
                type="number"
                disabled={!canEditSystem}
                value={settings.roof_area_sqm}
                onChange={(e) => setSettings({ ...settings, roof_area_sqm: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Runoff Coefficient</label>
              <input
                type="number"
                step={0.01}
                min={0.1}
                max={1.0}
                disabled={!canEditSystem}
                value={settings.runoff_coefficient}
                onChange={(e) =>
                  setSettings({ ...settings, runoff_coefficient: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tank Capacity (L)</label>
              <input
                type="number"
                disabled={!canEditSystem}
                value={settings.tank_capacity_liters}
                onChange={(e) =>
                  setSettings({ ...settings, tank_capacity_liters: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tank Height (cm)</label>
              <input
                type="number"
                disabled={!canEditSystem}
                value={settings.tank_height_cm}
                onChange={(e) => setSettings({ ...settings, tank_height_cm: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Almost Full Alert (%)</label>
              <input
                type="number"
                disabled={!canEditSystem}
                value={settings.almost_full_threshold_pct}
                onChange={(e) =>
                  setSettings({ ...settings, almost_full_threshold_pct: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Low Level Alert (%)</label>
              <input
                type="number"
                disabled={!canEditSystem}
                value={settings.low_level_threshold_pct}
                onChange={(e) =>
                  setSettings({ ...settings, low_level_threshold_pct: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Sensor Offline Timeout (s)
              </label>
              <input
                type="number"
                disabled={!canEditSystem}
                value={settings.sensor_timeout_seconds}
                onChange={(e) =>
                  setSettings({ ...settings, sensor_timeout_seconds: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Last Maintenance Date
              </label>
              <input
                type="date"
                disabled={!canEditSystem}
                value={settings.last_maintenance_date}
                onChange={(e) =>
                  setSettings({ ...settings, last_maintenance_date: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
              />
            </div>
          </div>

          {canEditSystem && (
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-leaf-600 hover:bg-leaf-700 text-white text-xs font-semibold"
            >
              <Save className="w-3.5 h-3.5" /> Save System Configuration
            </button>
          )}
        </form>
      )}

      {/* ESP32 IoT Key */}
      {settings && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-rain-600" /> ESP32 Hardware Ingestion Endpoint
          </h2>
          <p className="text-xs text-slate-600">
            Configure your ESP32 HTTP client to POST JSON sensor readings to{" "}
            <code className="px-1.5 py-0.5 bg-slate-100 rounded font-mono text-rain-700">
              {API_BASE_URL}/api/sensors/ingest
            </code>{" "}
            with header <code className="font-mono">X-IoT-API-Key</code>:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs font-mono text-slate-800">
              {settings.iot_api_key}
            </code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(settings.iot_api_key)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold"
            >
              <Copy className="w-3.5 h-3.5" /> Copy
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={handleRotateKey}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
              >
                Rotate Key
              </button>
            )}
          </div>
        </div>
      )}

      {/* Admin User Management */}
      {isAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-4 h-4 text-leaf-600" /> Institutional User &amp; Role Management
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{u.full_name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{u.email}</td>
                    <td className="py-2.5 px-3 text-slate-600">{u.department}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={u.role}
                        onChange={(e) => handleUserRoleChange(u.id, e.target.value as UserRole)}
                        className="px-2 py-1 border border-slate-200 rounded-lg bg-white font-semibold"
                      >
                        <option value="administrator">Administrator</option>
                        <option value="faculty">Faculty</option>
                        <option value="student">Student</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        disabled={u.id === user?.id}
                        onClick={() => handleToggleUserActive(u)}
                        className={`px-2.5 py-1 rounded-full font-bold ${
                          u.is_active
                            ? "bg-leaf-100 text-leaf-700"
                            : "bg-rose-100 text-rose-700"
                        } disabled:opacity-50`}
                      >
                        {u.is_active ? "Active" : "Disabled"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
