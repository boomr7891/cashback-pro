import React, { useEffect, useState } from "react";
import api, { formatApiError } from "@/lib/api";
import { toast } from "sonner";
import { fmtDate } from "@/lib/format";

const COLORS = {
  login: "bg-emerald-100 text-emerald-700",
  register: "bg-blue-100 text-blue-700",
  create_transaction: "bg-amber-100 text-amber-700",
  webhook_transaction: "bg-violet-100 text-violet-700",
  update_cashback_settings: "bg-slate-100 text-slate-700",
  update_profile: "bg-slate-100 text-slate-700",
  request_payout: "bg-emerald-100 text-emerald-700",
  password_reset: "bg-rose-100 text-rose-700",
  seed: "bg-slate-100 text-slate-700",
};

export default function AuditLogsPage() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/audit-logs", { params: { page, limit: 30 } });
      setItems(data.items); setTotal(data.total);
    } catch (err) { toast.error(formatApiError(err)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [page]);

  return (
    <div className="space-y-6" data-testid="audit-page">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: "Outfit" }}>Audit Log</h1>
        <p className="text-sm text-slate-500 mt-1">A trail of every important action in your account.</p>
      </div>
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden" data-testid="audit-table">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr className="text-xs uppercase tracking-wider text-slate-500">
              <th className="text-left px-6 py-3 font-medium">Action</th>
              <th className="text-left px-6 py-3 font-medium">Details</th>
              <th className="text-left px-6 py-3 font-medium">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && <tr><td colSpan={3} className="text-center py-12 text-slate-400">Loading...</td></tr>}
            {!loading && items.length === 0 && <tr><td colSpan={3} className="text-center py-12 text-slate-400">No activity yet.</td></tr>}
            {!loading && items.map(l => (
              <tr key={l.id} className="hover:bg-slate-50/60">
                <td className="px-6 py-3"><span className={`px-2.5 py-1 rounded-full text-xs font-medium ${COLORS[l.action] || "bg-slate-100 text-slate-700"}`}>{l.action.replaceAll("_", " ")}</span></td>
                <td className="px-6 py-3 text-slate-700">{l.details}</td>
                <td className="px-6 py-3 text-slate-500 text-xs">{fmtDate(l.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-200 text-xs text-slate-500">
          <span>{total} events</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 rounded border border-slate-200 disabled:opacity-40">Prev</button>
            <button disabled={items.length < 30} onClick={() => setPage(p => p + 1)} className="px-3 py-1 rounded border border-slate-200 disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}
