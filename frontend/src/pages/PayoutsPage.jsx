import React, { useEffect, useState } from "react";
import api, { formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { fmtINR, fmtDate } from "@/lib/format";
import { Wallet } from "lucide-react";

const STATUS_COLORS = {
  processing: "bg-amber-100 text-amber-800",
  completed: "bg-emerald-100 text-emerald-800",
  failed: "bg-rose-100 text-rose-800",
};

export default function PayoutsPage() {
  const [items, setItems] = useState([]);
  const [bal, setBal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ amount: "", method: "bank_transfer", destination: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/payouts");
      setItems(data.items); setBal(data.available_balance);
    } catch (err) { toast.error(formatApiError(err)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const onCreate = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await api.post("/payouts", { ...form, amount: parseFloat(form.amount) });
      toast.success("Payout requested");
      setOpen(false); setForm({ amount: "", method: "bank_transfer", destination: "" });
      load();
    } catch (err) { toast.error(formatApiError(err, "Could not request payout")); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6" data-testid="payouts-page">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: "Outfit" }}>Payouts</h1>
          <p className="text-sm text-slate-500 mt-1">Withdraw your cashback wallet balance.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-500 hover:bg-emerald-600" data-testid="request-payout-btn">Request payout</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Request a payout</DialogTitle>
              <DialogDescription>Withdraw your cashback balance to a destination of your choice.</DialogDescription>
            </DialogHeader>
            <form onSubmit={onCreate} className="space-y-4" data-testid="payout-form">
              <div className="text-sm text-slate-500">Available balance: <span className="font-semibold text-slate-900">{fmtINR(bal)}</span></div>
              <div className="space-y-1.5"><Label>Amount (₹)</Label>
                <Input type="number" step="0.01" min="0.01" max={bal} required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} data-testid="payout-amount-input" />
              </div>
              <div className="space-y-1.5"><Label>Method</Label>
                <Select value={form.method} onValueChange={(v) => setForm({ ...form, method: v })}>
                  <SelectTrigger data-testid="payout-method-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bank_transfer">Bank transfer</SelectItem>
                    <SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="paypal">PayPal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Destination (account / UPI / email)</Label>
                <Input required value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} data-testid="payout-destination-input" />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)} data-testid="payout-cancel-btn">Cancel</Button>
                <Button type="submit" className="bg-emerald-500 hover:bg-emerald-600" disabled={saving} data-testid="payout-submit-btn">{saving ? "Requesting..." : "Request"}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-xl p-6 md:p-8" data-testid="payout-balance-card">
        <div className="flex items-center gap-2 text-emerald-400 text-xs font-medium uppercase tracking-widest mb-2">
          <Wallet className="w-3.5 h-3.5" /> Available balance
        </div>
        <h2 className="text-3xl md:text-4xl font-semibold" style={{ fontFamily: "Outfit" }} data-testid="payout-balance-value">{fmtINR(bal)}</h2>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden" data-testid="payouts-table">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-xs uppercase tracking-wider text-slate-500">
                <th className="text-left px-6 py-3 font-medium">Date</th>
                <th className="text-left px-6 py-3 font-medium">Method</th>
                <th className="text-left px-6 py-3 font-medium">Destination</th>
                <th className="text-right px-6 py-3 font-medium">Amount</th>
                <th className="text-left px-6 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && <tr><td colSpan={5} className="text-center py-12 text-slate-400" data-testid="payouts-loading">Loading...</td></tr>}
              {!loading && items.length === 0 && <tr><td colSpan={5} className="text-center py-12 text-slate-400" data-testid="payouts-empty">No payouts yet.</td></tr>}
              {!loading && items.map(p => (
                <tr key={p.id} className="hover:bg-slate-50/60">
                  <td className="px-6 py-3 text-xs text-slate-500">{fmtDate(p.created_at)}</td>
                  <td className="px-6 py-3 text-slate-700">{p.method.replace("_", " ")}</td>
                  <td className="px-6 py-3 text-slate-700">{p.destination}</td>
                  <td className="px-6 py-3 text-right tabular-nums font-medium text-slate-900">{fmtINR(p.amount)}</td>
                  <td className="px-6 py-3"><Badge className={STATUS_COLORS[p.status] || "bg-slate-100 text-slate-700"}>{p.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
