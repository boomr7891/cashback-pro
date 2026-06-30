import React from "react";
import { Wallet } from "lucide-react";

export default function Logo({ size = "md", showName = true, theme = "light" }) {
  const dim = size === "sm" ? "w-8 h-8" : size === "lg" ? "w-12 h-12" : "w-10 h-10";
  const nameColor = theme === "dark" ? "text-white" : "text-slate-900";
  const subColor = theme === "dark" ? "text-slate-400" : "text-slate-400";
  return (
    <div className="flex items-center gap-2.5" data-testid="cashback-pro-logo">
      <div className={`${dim} rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-sm`}>
        <Wallet className="w-5 h-5 text-white" strokeWidth={2.2} />
      </div>
      {showName && (
        <div className="leading-tight">
          <div className={`font-semibold ${nameColor} tracking-tight`} style={{ fontFamily: "Outfit" }}>CashBack Pro</div>
          <div className={`text-[10px] uppercase tracking-widest ${subColor} -mt-0.5`}>Merchant Suite</div>
        </div>
      )}
    </div>
  );
}
