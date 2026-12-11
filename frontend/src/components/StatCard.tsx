import React from "react";

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: "blue" | "green" | "amber" | "rose" | "slate";
}

const ACCENT_CLASSES: Record<NonNullable<StatCardProps["accent"]>, string> = {
  blue: "bg-rain-50 text-rain-600 border-rain-100",
  green: "bg-leaf-50 text-leaf-600 border-leaf-100",
  amber: "bg-amber-50 text-amber-600 border-amber-100",
  rose: "bg-rose-50 text-rose-600 border-rose-100",
  slate: "bg-slate-100 text-slate-600 border-slate-200",
};

export function StatCard({ title, value, subtitle, icon, accent = "blue" }: StatCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 truncate">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>}
        </div>
        <div
          className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${ACCENT_CLASSES[accent]}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}
