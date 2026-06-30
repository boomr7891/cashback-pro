import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import api, { formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { fmtINR, fmtNum, fmtDate } from "@/lib/format";

export default function CustomersPage() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/customers", { params: { page, limit: 15, search: search || undefined } });
      setItems(data.items); setPages(data.pages); setTotal(data.total);
    } catch (err) { toast.error(formatApiError(err, "Failed to load customers")); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [page]);
  useEffect(() => { const t = setTimeout(() => { setPage(1); load(); }, 350); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [search]);

  return (
    <div className="space-y-6" data-testid="customers-page">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: "Outfit" }}>Customers</h1>
        <p className="text-sm text-slate-500 mt-1">Loyalty insights for every shopper.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search customers..." value={search} onChange={(e) => setSearch(e.target.value)} data-testid="customers-search-input" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden" data-testid="customers-table">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-xs uppercase tracking-wider text-slate-500">
                <th className="text-left px-6 py-3 font-medium">Customer</th>
                <th className="text-left px-6 py-3 font-medium">Contact</th>
                <th className="text-right px-6 py-3 font-medium">Visits</th>
                <th className="text-right px-6 py-3 font-medium">Lifetime spend</th>
                <th className="text-right px-6 py-3 font-medium">Cashback earned</th>
                <th className="text-left px-6 py-3 font-medium">Last visit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && <tr><td colSpan={6} className="text-center py-12 text-slate-400" data-testid="customers-loading">Loading...</td></tr>}
              {!loading && items.length === 0 && <tr><td colSpan={6} className="text-center py-12 text-slate-400" data-testid="customers-empty">No customers yet.</td></tr>}
              {!loading && items.map(c => (
                <tr key={c.id} className="hover:bg-slate-50/60" data-testid={`customer-row-${c.id}`}>
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-semibold text-sm">
                        {(c.name || "?").slice(0, 2).toUpperCase()}
                      </div>
                      <div className="font-medium text-slate-900">{c.name}</div>
                    </div>
                  </td>
                  <td className="px-6 py-3 text-slate-600">
                    <div>{c.phone || "—"}</div>
                    <div className="text-xs text-slate-400">{c.email || ""}</div>
                  </td>
                  <td className="px-6 py-3 text-right tabular-nums">{fmtNum(c.visits)}</td>
                  <td className="px-6 py-3 text-right tabular-nums font-medium text-slate-900">{fmtINR(c.total_spent)}</td>
                  <td className="px-6 py-3 text-right tabular-nums text-emerald-600 font-medium">{fmtINR(c.total_cashback)}</td>
                  <td className="px-6 py-3 text-slate-500 text-xs">{fmtDate(c.last_visit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-200 text-xs text-slate-500">
          <span data-testid="customers-pagination-info">Page {page} of {pages} · {total} customers</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)} data-testid="customers-prev-btn">Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)} data-testid="customers-next-btn">Next</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
