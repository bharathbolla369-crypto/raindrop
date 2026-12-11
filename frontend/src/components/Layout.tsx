import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  BrainCircuit,
  Calculator,
  Droplets,
  FileBarChart2,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Settings,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { LiveMonitoringStatus } from "../types";

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [liveStatus, setLiveStatus] = useState<LiveMonitoringStatus | null>(null);
  const [activeAlertsCount, setActiveAlertsCount] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    const loadHeaderStatus = async () => {
      try {
        const [live, alertsRes] = await Promise.all([
          api.getLiveMonitoring(5),
          api.getAlerts("active"),
        ]);
        if (mounted) {
          setLiveStatus(live);
          setActiveAlertsCount(alertsRes.alerts.length);
        }
      } catch {
        // Ignore transient polling errors
      }
    };
    void loadHeaderStatus();
    const timer = setInterval(loadHeaderStatus, 15000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  const navItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/monitoring", label: "Live Monitoring", icon: Activity },
    { to: "/app/calculator", label: "Rainwater Calculator", icon: Calculator },
    { to: "/ai-prediction", label: "AI Prediction", icon: BrainCircuit },
    { to: "/history", label: "Water History", icon: History },
    { to: "/alerts", label: "Smart Alerts", icon: Bell, badge: activeAlertsCount },
    { to: "/reports", label: "Reports", icon: FileBarChart2 },
    { to: "/settings", label: "Settings", icon: Settings },
  ];

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <NavLink to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rain-600 to-leaf-500 flex items-center justify-center text-white shadow-sm">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-slate-900 block leading-none">
                RainDrop
              </span>
              <span className="text-[11px] font-medium text-leaf-600">Smart RWH System</span>
            </div>
          </NavLink>
          <button
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-gradient-to-r from-rain-50 to-leaf-50 text-rain-700 border border-rain-200/70 font-semibold"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-100 text-rose-700">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-rain-100 text-rain-700 font-bold text-sm flex items-center justify-center uppercase">
              {user?.full_name.slice(0, 2) || "RD"}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{user?.full_name}</p>
              <p className="text-xs text-slate-500 capitalize truncate">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Campus Water Conservation Console
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {liveStatus && (
              <NavLink
                to="/monitoring"
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  liveStatus.active_mode === "simulation"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : liveStatus.hardware_connected
                    ? "bg-leaf-50 text-leaf-700 border-leaf-200"
                    : "bg-rose-50 text-rose-700 border-rose-200"
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                {liveStatus.active_mode === "simulation"
                  ? "Simulation Mode"
                  : liveStatus.hardware_connected
                  ? "ESP32 Connected"
                  : "Live IoT: Disconnected"}
              </NavLink>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
