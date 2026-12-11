import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Calculator,
  CheckCircle2,
  Cpu,
  Droplets,
  Leaf,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-800 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-100 bg-white/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rain-600 to-leaf-500 flex items-center justify-center text-white shadow-sm">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold text-slate-900 tracking-tight">RainDrop</span>
              <span className="hidden sm:inline ml-2 text-xs font-medium text-leaf-700 bg-leaf-50 px-2 py-0.5 rounded-full border border-leaf-200">
                Smart RWH Platform
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/calculator"
              className="hidden sm:inline-flex text-sm font-medium text-slate-600 hover:text-rain-700 px-3 py-2"
            >
              Quick Calculator
            </Link>
            <Link
              to={user ? "/dashboard" : "/auth"}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-rain-600 to-leaf-600 text-white text-sm font-semibold shadow-sm hover:opacity-95 transition"
            >
              {user ? "Open Dashboard" : "Sign In / Register"}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-rain-50/80 via-white to-leaf-50/40 pt-16 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-leaf-50 border border-leaf-200 text-leaf-700 text-xs font-semibold">
              <Leaf className="w-3.5 h-3.5" /> Built for Schools, Colleges, Homes &amp; Smart Campuses
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Intelligent Rainwater Harvesting &amp;{" "}
              <span className="bg-gradient-to-r from-rain-600 to-leaf-600 bg-clip-text text-transparent">
                Sustainable Water Management
              </span>
            </h1>
            <p className="text-lg text-slate-600 leading-relaxed max-w-2xl">
              RainDrop combines real-time ESP32 IoT tank telemetry, machine-learning rainfall and
              demand forecasting, interactive catchment modeling, and automated overflow protection
              in one unified campus conservation platform.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to={user ? "/dashboard" : "/auth"}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-rain-600 hover:bg-rain-700 text-white font-semibold shadow-md shadow-rain-600/20 transition"
              >
                {user ? "Go to Live Console" : "Launch Campus Demo"}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/calculator"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-slate-200 hover:border-rain-300 text-slate-700 font-semibold transition"
              >
                <Calculator className="w-4 h-4 text-leaf-600" />
                Try Rainwater Calculator
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    System Capabilities
                  </p>
                  <p className="text-base font-bold text-slate-900">End-to-End Conservation Loop</p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rain-50 text-rain-700 border border-rain-200">
                  IoT + AI Ready
                </span>
              </div>

              <div className="space-y-3.5">
                {[
                  {
                    icon: Cpu,
                    title: "ESP32 Hardware & Simulation Modes",
                    desc: "Ultrasonic tank depth, flow meter & rain sensor with strict live/simulated separation.",
                  },
                  {
                    icon: BrainCircuit,
                    title: "ML Rainfall & Demand Forecasting",
                    desc: "Ridge regression + seasonal harmonics predict 14-day yield and shortage risk.",
                  },
                  {
                    icon: Activity,
                    title: "Smart Overflow & Leak Alerts",
                    desc: "Instant alerts for tank full, low reserve, consumption anomalies, and sensor offline.",
                  },
                  {
                    icon: ShieldCheck,
                    title: "Role-Based Campus Governance",
                    desc: "Administrator, Faculty, and Student views with PDF/CSV reporting.",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100"
                    >
                      <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-rain-600 shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Key Modules */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Designed for Real-World Institutional Impact
          </h2>
          <p className="mt-2 text-slate-600 text-sm sm:text-base">
            Every formula, forecast, and sensor threshold works both in Simulation Mode for classroom
            demos and in Live IoT Mode with physical ESP32 microcontrollers.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            "Harvestable Yield = Roof Area × Rainfall × Runoff Coefficient",
            "Live Tank Volume & Ultrasonic Distance Calibration",
            "Daily, Weekly & Monthly Analytics with Recharts",
            "Z-Score Consumption Anomaly & Leak Detection",
            "Exportable PDF & CSV Sustainability Audit Reports",
            "Supabase / PostgreSQL & Local SQLite Persistence",
          ].map((feat) => (
            <div
              key={feat}
              className="flex items-start gap-3 p-5 rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <CheckCircle2 className="w-5 h-5 text-leaf-600 shrink-0 mt-0.5" />
              <p className="text-sm font-semibold text-slate-800">{feat}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-200 bg-slate-50 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>RainDrop — Smart Rainwater Harvesting &amp; Water Management System</p>
          <p>FastAPI • React + TypeScript • Tailwind CSS • Scikit-Learn • ESP32</p>
        </div>
      </footer>
    </div>
  );
}
