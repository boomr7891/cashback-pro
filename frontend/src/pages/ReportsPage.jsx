import React, { useEffect, useState } from "react";
import api, { API_BASE, formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { fmtINR, fmtNum } from "@/lib/format";
import { FileDown, FileText } from "lucide-react";

export default function ReportsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/reports/summary?days=${days}`);
      setData(data);
    } catch (err) { toast.error(formatApiError(err)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [days]);

  const download = async (path, filename) => {
    try {
      const token = localStorage.getItem("cbp_token");
      const res = await fetch(`${API_BASE}${path}?days=${days}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      toast.success("Export ready");
    } catch (err) { toast.error(err.message || "Export failed"); }
  };

  return (
    <div className="space-y-6" data-testid="reports-page">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: "Outfit" }}>Reports</h1>
          <p className="text-sm text-slate-500 mt-1">Insights and exports for your finance team.</p>
        </div>
        <div className="flex gap-2 items-center">
          <Select value={String(days)} onValueChange={(v) => setDays(parseInt(v))}>
            <SelectTrigger className="w-32" data-testid="reports-range-select"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
              <SelectItem value="365">Last 365 days</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => download("/reports/export/csv", `transactions-${days}d.csv`)} data-testid="export-csv-btn"><FileDown className="w-4 h-4 mr-2" />CSV</Button>
          <Button className="bg-emerald-500 hover:bg-emerald-600" onClick={() => download("/reports/export/pdf", `report-${days}d.pdf`)} data-testid="export-pdf-btn"><FileText className="w-4 h-4 mr-2" />PDF</Button>
        </div>
      </div>

      {loading && <div className="text-slate-400 py-12 text-center" data-testid="reports-loading">Loading...</div>}
      {!loading && data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { label: "Total Sales", value: fmtINR(data.total_sales), testid: "report-total-sales" },
              { label: "Total Cashback", value: fmtINR(data.total_cashback), testid: "report-total-cashback" },
              { label: "Transactions", value: fmtNum(data.total_transactions), testid: "report-total-transactions" },
              { label: "Avg Ticket", value: fmtINR(data.avg_transaction), testid: "report-avg-ticket" },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-6" data-testid={k.testid}>
                <div className="text-xs uppercase tracking-wider text-slate-500 font-medium mb-2">{k.label}</div>
                <div className="text-2xl font-semibold text-slate-900" style={{ fontFamily: "Outfit" }}>{k.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6" data-testid="report-method-breakdown">
              <h3 className="text-lg font-semibold text-slate-900 mb-4" style={{ fontFamily: "Outfit" }}>Payment method breakdown</h3>
              <div className="space-y-3">
                {data.method_breakdown.length === 0 && <div className="text-slate-400 text-sm">No data</div>}
                {data.method_breakdown.map(m => {
                  const pct = data.total_sales ? (m.amount / data.total_sales) * 100 : 0;
                  return (
                    <div key={m.method}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-slate-700 capitalize font-medium">{m.method}</span>
                        <span className="tabular-nums text-slate-900 font-medium">{fmtINR(m.amount)}</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6" data-testid="report-top-customers">
              <h3 className="text-lg font-semibold text-slate-900 mb-4" style={{ fontFamily: "Outfit" }}>Top customers</h3>
              <div className="space-y-3">
                {data.top_customers.length === 0 && <div className="text-slate-400 text-sm">No data</div>}
                {data.top_customers.map((c, i) => (
                  <div key={c.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 text-xs flex items-center justify-center font-semibold">{i + 1}</div>
                      <span className="text-slate-700 font-medium">{c.name}</span>
                    </div>
                    <span className="tabular-nums text-slate-900 font-medium">{fmtINR(c.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
