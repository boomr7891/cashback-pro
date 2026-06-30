import React from "react";

export function MetricCard({ label, value, delta, icon: Icon, testid, accent = "emerald" }) {
  const isPos = (delta || 0) >= 0;
  return (
    <div
      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-2 relative overflow-hidden hover:shadow-md transition-all"
      data-testid={testid}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wider text-slate-500 font-medium">{label}</span>
        {Icon && (
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center bg-${accent}-50`}>
            <Icon className={`w-4.5 h-4.5 text-${accent}-600`} strokeWidth={1.8} />
          </div>
        )}
      </div>
      <div className="text-2xl md:text-3xl font-semibold text-slate-900" style={{ fontFamily: "Outfit" }} data-testid={`${testid}-value`}>
        {value}
      </div>
      {typeof delta === "number" && (
        <div className={`text-xs font-medium ${isPos ? "text-emerald-600" : "text-rose-600"}`}>
          {isPos ? "▲" : "▼"} {Math.abs(delta).toFixed(1)}% vs yesterday
        </div>
      )}
    </div>
  );
}

export function Sparkline() { return null; }
