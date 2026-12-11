interface TankVisualizerProps {
  currentLiters: number;
  capacityLiters: number;
  percentage: number;
  overflowLiters?: number;
  isSimulated?: boolean;
  label?: string;
}

export function TankVisualizer({
  currentLiters,
  capacityLiters,
  percentage,
  overflowLiters = 0,
  isSimulated,
  label = "Main Campus Storage Tank",
}: TankVisualizerProps) {
  const clampedPct = Math.max(0, Math.min(100, percentage));
  const isWarning = clampedPct >= 85;
  const isLow = clampedPct <= 20;

  const waterGradient =
    clampedPct >= 95
      ? "from-rose-600 via-amber-500 to-rain-500"
      : isLow
      ? "from-amber-600 via-amber-500 to-amber-400"
      : "from-rain-700 via-rain-500 to-leaf-400";

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{label}</h3>
          <p className="text-xs text-slate-500">
            Capacity: {capacityLiters.toLocaleString()} L
          </p>
        </div>
        {isSimulated !== undefined && (
          <span
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
              isSimulated
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : "bg-leaf-50 text-leaf-700 border-leaf-200"
            }`}
          >
            {isSimulated ? "Simulated" : "Live Sensor"}
          </span>
        )}
      </div>

      <div className="flex items-center justify-center gap-6 my-2">
        {/* Vertical Tank Cylinder */}
        <div className="relative w-36 h-56 rounded-2xl border-4 border-slate-300 bg-slate-100 overflow-hidden shadow-inner flex flex-col justify-end">
          <div className="absolute top-0 inset-x-0 h-5 bg-slate-200/90 border-b border-slate-300 z-20 flex items-center justify-center">
            <span className="text-[9px] font-bold uppercase tracking-widest text-slate-600">
              Ultrasonic Cap
            </span>
          </div>

          <div
            className={`w-full bg-gradient-to-t ${waterGradient} transition-all duration-700 relative overflow-hidden`}
            style={{ height: `${clampedPct}%` }}
          >
            <div className="absolute -top-2 left-0 w-[200%] h-4 bg-white/35 rounded-full animate-wave" />
          </div>

          {/* Scale lines */}
          <div className="absolute inset-0 flex flex-col justify-between py-6 px-2.5 pointer-events-none z-10 text-[10px] font-mono text-slate-600">
            <div className="border-b border-slate-400/40 flex justify-between">
              <span>100%</span>
            </div>
            <div className="border-b border-slate-400/40 flex justify-between">
              <span>75%</span>
            </div>
            <div className="border-b border-slate-400/40 flex justify-between">
              <span>50%</span>
            </div>
            <div className="border-b border-slate-400/40 flex justify-between">
              <span>25%</span>
            </div>
            <div className="flex justify-between">
              <span>0%</span>
            </div>
          </div>
        </div>

        {/* Readout Stats */}
        <div className="space-y-3">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase">Current Level</p>
            <p className="text-3xl font-extrabold text-rain-700">{clampedPct.toFixed(1)}%</p>
            <p className="text-sm font-semibold text-slate-700">
              {currentLiters.toLocaleString()} L
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase">Available Space</p>
            <p className="text-sm font-bold text-leaf-700">
              {Math.max(0, capacityLiters - currentLiters).toLocaleString()} L
            </p>
          </div>
          {(overflowLiters > 0 || isWarning || isLow) && (
            <div
              className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border ${
                overflowLiters > 0 || clampedPct >= 95
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {overflowLiters > 0
                ? `Overflow: ${overflowLiters.toLocaleString()} L`
                : isWarning
                ? "Tank Almost Full"
                : "Low Reserve Warning"}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
