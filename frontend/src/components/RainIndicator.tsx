import { CloudRain } from "lucide-react";

interface RainIndicatorProps {
  rainfallMm: number;
  isRaining: boolean;
  label?: string;
}

export function RainIndicator({ rainfallMm, isRaining, label }: RainIndicatorProps) {
  const dropCount = isRaining ? Math.min(10, Math.max(3, Math.ceil(rainfallMm))) : 0;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-rain-100 bg-gradient-to-br from-rain-50 via-white to-leaf-50 p-4">
      <div className="flex items-center justify-between gap-3 relative z-10">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center ${
              isRaining
                ? "bg-rain-600 text-white shadow-md shadow-rain-500/25"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <CloudRain className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {label ?? "Precipitation Sensor"}
            </p>
            <p className="text-lg font-bold text-slate-900">
              {rainfallMm.toFixed(1)} mm{" "}
              <span
                className={`ml-1.5 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                  isRaining ? "bg-rain-100 text-rain-700" : "bg-slate-100 text-slate-600"
                }`}
              >
                {isRaining ? "Rain Active" : "Dry"}
              </span>
            </p>
          </div>
        </div>
      </div>

      {isRaining && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-45">
          {Array.from({ length: dropCount }).map((_, idx) => (
            <span
              key={idx}
              className="absolute top-0 w-0.5 h-3.5 bg-rain-500 rounded-full animate-raindrop"
              style={{
                left: `${8 + idx * 9}%`,
                animationDelay: `${(idx % 5) * 0.22}s`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
