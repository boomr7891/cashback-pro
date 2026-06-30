import React from "react";
import Logo from "@/components/Logo";

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Visual side */}
      <div className="hidden lg:flex lg:w-[42%] relative overflow-hidden bg-slate-900 text-white p-12 flex-col justify-between">
        <Logo theme="dark" />
        <div className="absolute inset-0 opacity-20 pointer-events-none"
             style={{ backgroundImage: "radial-gradient(circle at 20% 20%, #10B981 0%, transparent 40%), radial-gradient(circle at 80% 70%, #34D399 0%, transparent 50%)" }} />
        <div className="relative z-10 max-w-md">
          <h1 className="text-4xl font-semibold leading-tight mb-4" style={{ fontFamily: "Outfit" }}>
            Grow loyalty. Reward customers. Track everything.
          </h1>
          <p className="text-slate-300 leading-relaxed">
            CashBack Pro gives merchants a fast, trustworthy way to run cashback programs,
            understand customers and grow repeat revenue.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-4 text-sm">
            <div>
              <div className="text-2xl font-semibold text-emerald-400">5%</div>
              <div className="text-slate-400">Avg cashback</div>
            </div>
            <div>
              <div className="text-2xl font-semibold text-emerald-400">3x</div>
              <div className="text-slate-400">Repeat visits</div>
            </div>
            <div>
              <div className="text-2xl font-semibold text-emerald-400">99.9%</div>
              <div className="text-slate-400">Uptime</div>
            </div>
          </div>
        </div>
        <div className="relative z-10 text-xs text-slate-400">© {new Date().getFullYear()} CashBack Pro</div>
      </div>

      {/* Form side */}
      <div className="flex-1 flex items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-md fade-up">
          <div className="lg:hidden mb-8"><Logo /></div>
          <h2 className="text-2xl md:text-3xl font-semibold text-slate-900 mb-2" style={{ fontFamily: "Outfit" }}>{title}</h2>
          {subtitle && <p className="text-sm text-slate-500 mb-8">{subtitle}</p>}
          {children}
          {footer && <div className="mt-6 text-sm text-slate-500 text-center">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
