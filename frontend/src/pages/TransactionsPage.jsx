import React, { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import api, { formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { fmtINR, fmtDate } from "@/lib/format";

const METHOD_LABEL = { qr: "QR", upi: "UPI", card: "Card", cash: "Cash" };

export default function TransactionsPage() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [limit] = useState(15);
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("all");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ customer_name: "", customer_phone: "", amount: "", payment_method: "qr", notes: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/transactions", { params: { page, limit, search: search || undefined, payment_method: method } });
      setItems(data.items); setPages(data.pages); setTotal(data.total);
    } catch (err) { toast.error(formatApiError(err, "Failed to load transactions")); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [page, method]);
  useEffect(() => { const t = setTimeout(() => { setPage(1); load(); }, 350); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [search]);

  const onCreate = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await api.post("/transactions", { ...form, amount: parseFloat(form.amount) });
      toast.success("Transaction recorded");
      setOpen(false); setForm({ customer_name: "", customer_phone: "", amount: "", payment_method: "qr", notes: "" });
      load();
    } catch (err) { toast.error(formatApiError(err, "Could not create transaction")); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6" data-testid="transactions-page">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: "Outfit" }}>Transactions</h1>
          <p className="text-sm text-slate-500 mt-1">All sales and cashback events.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-500 hover:bg-emerald-600 text-white" data-testid="new-transaction-btn"><Plus className="w-4 h-4 mr-2" />New transaction</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Record transaction</DialogTitle>
              <DialogDescription>Manually log a customer purchase and award cashback.</DialogDescription>
            </DialogHeader>
            <form onSubmit={onCreate} className="space-y-4" data-testid="new-transaction-form">
              <div className="space-y-1.5"><Label>Customer name</Label>
                <Input required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} data-testid="tx-customer-name-input" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label>Phone</Label>
                  <Input value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} data-testid="tx-customer-phone-input" />
                </div>
                <div className="space-y-1.5"><Label>Amount (₹)</Label>
                  <Input type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} data-testid="tx-amount-input" />
                </div>
              </div>
              <div className="space-y-1.5"><Label>Payment method</Label>
                <Select value={form.payment_method} onValueChange={(v) => setForm({ ...form, payment_method: v })}>
                  <SelectTrigger data-testid="tx-method-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="qr">QR</SelectItem><SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="card">Card</SelectItem><SelectItem value="cash">Cash</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)} data-testid="tx-cancel-btn">Cancel</Button>
                <Button type="submit" className="bg-emerald-500 hover:bg-emerald-600" disabled={saving} data-testid="tx-submit-btn">{saving ? "Saving..." : "Record"}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-center" data-testid="tx-filters">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search by name, phone, email..." value={search} onChange={(e) => setSearch(e.target.value)} data-testid="tx-search-input" />
        </div>
        <Select value={method} onValueChange={(v) => { setMethod(v); setPage(1); }}>
          <SelectTrigger className="w-40" data-testid="tx-method-filter"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All methods</SelectItem><SelectItem value="qr">QR</SelectItem>
            <SelectItem value="upi">UPI</SelectItem><SelectItem value="card">Card</SelectItem><SelectItem value="cash">Cash</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden" data-testid="tx-table">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-xs uppercase tracking-wider text-slate-500">
                <th className="text-left px-6 py-3 font-medium">Customer</th>
                <th className="text-left px-6 py-3 font-medium">Method</th>
                <th className="text-right px-6 py-3 font-medium">Amount</th>
                <th className="text-right px-6 py-3 font-medium">Cashback</th>
                <th className="text-left px-6 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-400" data-testid="tx-loading">Loading transactions...</td></tr>
              )}
              {!loading && items.length === 0 && (
                <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-400" data-testid="tx-empty">No transactions match your filters.</td></tr>
              )}
              {!loading && items.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/60 transition-colors" data-testid={`tx-row-${t.id}`}>
                  <td className="px-6 py-3">
                    <div className="font-medium text-slate-900">{t.customer_name}</div>
                    <div className="text-xs text-slate-500">{t.customer_phone || t.customer_email || "—"}</div>
                  </td>
                  <td className="px-6 py-3"><Badge variant="secondary" className="bg-slate-100 text-slate-700">{METHOD_LABEL[t.payment_method] || t.payment_method}</Badge></td>
                  <td className="px-6 py-3 text-right tabular-nums font-medium text-slate-900">{fmtINR(t.amount)}</td>
                  <td className="px-6 py-3 text-right tabular-nums text-emerald-600 font-medium">{fmtINR(t.cashback)}</td>
                  <td className="px-6 py-3 text-slate-500 text-xs">{fmtDate(t.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-200 text-xs text-slate-500">
          <span data-testid="tx-pagination-info">Page {page} of {pages} · {total} transactions</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)} data-testid="tx-prev-btn">Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)} data-testid="tx-next-btn">Next</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
