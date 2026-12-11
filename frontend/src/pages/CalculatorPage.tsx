import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Calculator, Droplets, Leaf, Sprout } from "lucide-react";
import { api } from "../api/client";
import { TankVisualizer } from "../components/TankVisualizer";
import { useAuth } from "../context/AuthContext";
import type { CalculatorResult } from "../types";

const MATERIALS = [
  { id: "metal_sheet", name: "Metal Sheet", coefficient: 0.9, note: "High Efficiency (90%)" },
  { id: "concrete_tiles", name: "Concrete / Tiles", coefficient: 0.8, note: "Medium Efficiency (80%)" },
  { id: "asphalt_shingles", name: "Asphalt / Brick", coefficient: 0.7, note: "Moderate Efficiency (70%)" },
  { id: "green_roof", name: "Green Roof", coefficient: 0.5, note: "Eco Retention (50%)" },
];

const CLIMATE_PRESETS = [
  { label: "Drought (15 mm)", value: 15 },
  { label: "Light (50 mm)", value: 50 },
  { label: "Average (120 mm)", value: 120 },
  { label: "Monsoon (280 mm)", value: 280 },
];

export function CalculatorPage({ standalone = false }: { standalone?: boolean }) {
  const { user } = useAuth();
  const [roofArea, setRoofArea] = useState(150);
  const [rainfallMm, setRainfallMm] = useState(120);
  const [runoffCoeff, setRunoffCoeff] = useState(0.9);
  const [tankCapacity, setTankCapacity] = useState(5000);
  const [currentTank, setCurrentTank] = useState(0);
  const [tariff, setTariff] = useState(2.5);
  const [result, setResult] = useState<CalculatorResult | null>(null);

  // Instant calculation on every input change via backend API with instant client fallback
  useEffect(() => {
    const harvestable = Number((roofArea * rainfallMm * runoffCoeff).toFixed(2));
    const availableSpace = Math.max(0, tankCapacity - currentTank);
    const captured = Number(Math.min(harvestable, availableSpace).toFixed(2));
    const projected = Number(Math.min(tankCapacity, currentTank + captured).toFixed(2));
    const overflow = Number(Math.max(0, harvestable - availableSpace).toFixed(2));
    const fillPct = Number(Math.min(100, (projected / Math.max(1, tankCapacity)) * 100).toFixed(1));

    setResult({
      harvestable_water_liters: harvestable,
      captured_in_tank_liters: captured,
      projected_tank_liters: projected,
      tank_fill_percentage: fillPct,
      potential_overflow_liters: overflow,
      is_overflowing: overflow > 0,
      estimated_cost_savings: Number(((captured / 1000) * tariff).toFixed(2)),
      toilet_flushes_equivalent: Math.floor(captured / 6),
      plants_watered_equivalent: Math.floor(captured / 2),
      drinking_person_days_equivalent: Math.floor(captured / 2),
      formula_text: `${roofArea} m² × ${rainfallMm} mm × ${runoffCoeff.toFixed(2)} = ${harvestable.toLocaleString()} Litres`,
    });

    const handle = setTimeout(() => {
      void api
        .computeCalculator({
          roof_area_sqm: roofArea,
          rainfall_mm: rainfallMm,
          runoff_coefficient: runoffCoeff,
          tank_capacity_liters: tankCapacity,
          current_tank_liters: currentTank,
          water_tariff_per_1000l: tariff,
        })
        .then(setResult)
        .catch(() => {});
    }, 150);

    return () => clearTimeout(handle);
  }, [roofArea, rainfallMm, runoffCoeff, tankCapacity, currentTank, tariff]);

  return (
    <div className={standalone ? "min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8" : "space-y-6"}>
      <div className={standalone ? "max-w-7xl mx-auto space-y-6" : "space-y-6"}>
        {standalone && (
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-rain-700"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Home
            </Link>
            <Link
              to={user ? "/dashboard" : "/auth"}
              className="px-4 py-2 rounded-xl bg-rain-600 text-white text-xs font-semibold"
            >
              {user ? "Open Dashboard" : "Sign In"}
            </Link>
          </div>
        )}

        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Calculator className="w-6 h-6 text-rain-600" /> Interactive Rainwater Harvesting Calculator
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Formula: <span className="font-mono font-semibold text-leaf-700">Harvestable Water (Litres) = Roof Area (m²) × Rainfall (mm) × Runoff Coefficient</span>
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <label className="font-semibold text-slate-700">Roof Catchment Area (m²)</label>
                <span className="font-bold text-rain-700">
                  {roofArea} m² ({Math.round(roofArea * 10.764)} sq ft)
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={20}
                  max={1000}
                  step={5}
                  value={roofArea}
                  onChange={(e) => setRoofArea(Number(e.target.value))}
                  className="flex-1 accent-rain-600"
                />
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={roofArea}
                  onChange={(e) => setRoofArea(Math.max(1, Number(e.target.value)))}
                  className="w-24 px-2.5 py-1.5 text-sm border border-slate-200 rounded-xl font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Roof Material &amp; Runoff Coefficient (C)
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {MATERIALS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setRunoffCoeff(m.coefficient)}
                    className={`p-3 rounded-xl border text-left transition ${
                      Math.abs(runoffCoeff - m.coefficient) < 0.01
                        ? "border-rain-500 bg-rain-50/70 ring-1 ring-rain-500"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">{m.name}</p>
                    <p className="text-xs font-semibold text-leaf-700 mt-0.5">C = {m.coefficient.toFixed(2)}</p>
                    <p className="text-[11px] text-slate-500">{m.note}</p>
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-500">Custom Runoff Coefficient:</span>
                <input
                  type="number"
                  min={0.1}
                  max={1.0}
                  step={0.05}
                  value={runoffCoeff}
                  onChange={(e) =>
                    setRunoffCoeff(Math.min(1, Math.max(0.1, Number(e.target.value))))
                  }
                  className="w-24 px-2.5 py-1 text-sm border border-slate-200 rounded-lg font-semibold"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <label className="font-semibold text-slate-700">Rainfall Depth (mm)</label>
                <span className="font-bold text-rain-700">{rainfallMm} mm</span>
              </div>
              <div className="grid grid-cols-4 gap-2 mb-2">
                {CLIMATE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setRainfallMm(p.value)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition ${
                      rainfallMm === p.value
                        ? "bg-rain-600 text-white border-rain-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={400}
                  step={5}
                  value={rainfallMm}
                  onChange={(e) => setRainfallMm(Number(e.target.value))}
                  className="flex-1 accent-rain-600"
                />
                <input
                  type="number"
                  min={0}
                  max={2000}
                  value={rainfallMm}
                  onChange={(e) => setRainfallMm(Math.max(0, Number(e.target.value)))}
                  className="w-24 px-2.5 py-1.5 text-sm border border-slate-200 rounded-xl font-semibold"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tank Capacity (L)
                </label>
                <input
                  type="number"
                  min={100}
                  step={500}
                  value={tankCapacity}
                  onChange={(e) => setTankCapacity(Math.max(100, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Stored (L)
                </label>
                <input
                  type="number"
                  min={0}
                  max={tankCapacity}
                  step={250}
                  value={currentTank}
                  onChange={(e) =>
                    setCurrentTank(Math.min(tankCapacity, Math.max(0, Number(e.target.value))))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tariff ($ / 1000L)
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.25}
                  value={tariff}
                  onChange={(e) => setTariff(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="lg:col-span-6 space-y-5">
            {result && (
              <>
                <TankVisualizer
                  currentLiters={result.projected_tank_liters}
                  capacityLiters={tankCapacity}
                  percentage={result.tank_fill_percentage}
                  overflowLiters={result.potential_overflow_liters}
                  label="Projected Storage Outcome"
                />

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500 uppercase">
                      Estimated Harvestable
                    </p>
                    <p className="text-2xl font-extrabold text-rain-700 mt-1">
                      {result.harvestable_water_liters.toLocaleString()} L
                    </p>
                    <p className="text-xs text-slate-500 mt-1 font-mono">{result.formula_text}</p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500 uppercase">
                      Potential Overflow
                    </p>
                    <p
                      className={`text-2xl font-extrabold mt-1 ${
                        result.is_overflowing ? "text-rose-600" : "text-leaf-600"
                      }`}
                    >
                      {result.potential_overflow_liters.toLocaleString()} L
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {result.is_overflowing
                        ? "Consider larger storage or recharge pit"
                        : "100% captured within tank capacity"}
                    </p>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-rain-600 to-leaf-600 rounded-2xl p-5 text-white shadow-md">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase font-semibold text-rain-100">
                        Estimated Utility Water Savings
                      </p>
                      <p className="text-3xl font-extrabold mt-0.5">
                        ${result.estimated_cost_savings.toFixed(2)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs">
                      <div className="flex items-center gap-1.5">
                        <Droplets className="w-4 h-4" />
                        <span>{result.toilet_flushes_equivalent.toLocaleString()} flushes</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Sprout className="w-4 h-4" />
                        <span>{result.plants_watered_equivalent.toLocaleString()} plants</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Leaf className="w-4 h-4" />
                        <span>{result.drinking_person_days_equivalent.toLocaleString()} person-days</span>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
