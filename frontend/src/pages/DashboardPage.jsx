import React, { useEffect, useState } from "react";
import { ArrowLeftRight, TrendingUp, Users, Wallet, IndianRupee } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid } from "recharts";
import { MetricCard } from "@/components/MetricCard";
import { fmtINR, fmtNum, fmtDay } from "@/lib/format";
import api, { formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const RANGES = [{ d: 7, label: "7d" }, { d: 30, label: "30d" }, { d: 90, label: "90d" }];

function ChartTooltip({ active, payload, label, prefix = "" }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-md px-3 py-2 text-xs">
      <div className="text-slate-500 mb-1">{fmtDay(label)}</div>
      <div className="font-semibold text-slate-900">{prefix}{fmtINR(payload[0].value)}</div>
    </div>
  );
}

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [salesRange, setSalesRange] = useState(7);
  const [cbRange, setCbRange] = useState(7);
  const [sales, setSales] = useState([]);
  const [cb, setCb] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, sc, cc] = await Promise.all([
        api.get("/dashboard/summary"),
        api.get(`/dashboard/sales-chart?days=${salesRange}`),
        api.get(`/dashboard/cashback-chart?days=${cbRange}`),
      ]);
      setSummary(s.data);
      setSales(sc.data.series);
      setCb(cc.data.series);
    } catch (err) {
      toast.error(formatApiError(err, "Failed to load dashboard"));
    } finally { setLoading(false); }
  };

  useEffect(() => { loadAll(); /* eslint-disable-next-line */ }, [salesRange, cbRange]);

  if (loading && !summary) {
    return <div className="flex items-center justify-center py-24" data-testid="dashboard-loading">
      <div className="w-8 h-8 rounded-full border-2 border-emerald-200 border-t-emerald-500 animate-spin" />
    </div>;
  }

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: "Outfit" }}>Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">A snapshot of your store performance.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        <MetricCard label="Today's Sales" value={fmtINR(summary?.today_sales)} delta={summary?.sales_delta_pct} icon={IndianRupee} testid="metric-today-sales" />
        <MetricCard label="Today's Cashback" value={fmtINR(summary?.today_cashback)} icon={Wallet} testid="metric-today-cashback" />
        <MetricCard label="Total Transactions" value={fmtNum(summary?.total_transactions)} icon={ArrowLeftRight} testid="metric-total-transactions" />
        <MetricCard label="Total Customers" value={fmtNum(summary?.total_customers)} icon={Users} testid="metric-total-customers" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales chart */}
        <div className="bg-white border border-slate-200 rounded-xl p-6" data-testid="sales-chart-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900" style={{ fontFamily: "Outfit" }}>Sales overview</h3>
              <p className="text-xs text-slate-500">Daily revenue trend</p>
            </div>
            <div className="flex bg-slate-100 rounded-lg p-1">
              {RANGES.map(r => (
                <button
                  key={r.d}
                  onClick={() => setSalesRange(r.d)}
                  data-testid={`sales-range-${r.d}`}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    salesRange === r.d ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
                  }`}
                >{r.label}</button>
              ))}
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sales} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "#94A3B8", fontSize: 11 }} tickFormatter={fmtDay} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip prefix="" />} />
                <Area type="monotone" dataKey="sales" stroke="#10B981" strokeWidth={2.5} fill="url(#sg)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cashback chart */}
        <div className="bg-white border border-slate-200 rounded-xl p-6" data-testid="cashback-chart-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900" style={{ fontFamily: "Outfit" }}>Cashback paid</h3>
              <p className="text-xs text-slate-500">Daily cashback awarded</p>
            </div>
            <div className="flex bg-slate-100 rounded-lg p-1">
              {RANGES.map(r => (
                <button
                  key={r.d} onClick={() => setCbRange(r.d)}
                  data-testid={`cashback-range-${r.d}`}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    cbRange === r.d ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
                  }`}
                >{r.label}</button>
              ))}
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cb} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "#94A3B8", fontSize: 11 }} tickFormatter={fmtDay} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="cashback" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4" data-testid="cashback-balance-banner">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-medium uppercase tracking-widest mb-2">
            <TrendingUp className="w-3.5 h-3.5" /> Cashback wallet
          </div>
          <h2 className="text-3xl md:text-4xl font-semibold" style={{ fontFamily: "Outfit" }}>
            {fmtINR(summary?.cashback_balance)}
          </h2>
          <p className="text-sm text-slate-300 mt-1">Available cashback distributed to your customers</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" className="bg-white text-slate-900 hover:bg-slate-100" onClick={() => window.location.assign("/payouts")} data-testid="banner-payouts-btn">View payouts</Button>
          <Button className="bg-emerald-500 hover:bg-emerald-600" onClick={() => window.location.assign("/cashback")} data-testid="banner-settings-btn">Cashback settings</Button>
        </div>
      </div>
    </div>
  );
}
