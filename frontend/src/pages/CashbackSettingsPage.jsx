import React, { useEffect, useState } from "react";
import api, { formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";

export default function CashbackSettingsPage() {
  const { refreshUser } = useAuth();
  const [form, setForm] = useState({ cashback_percentage: 5, min_purchase_amount: 0, max_cashback_amount: 1000 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/cashback/settings");
        setForm({
          cashback_percentage: data.cashback_percentage,
          min_purchase_amount: data.min_purchase_amount,
          max_cashback_amount: data.max_cashback_amount,
        });
      } catch (err) { toast.error(formatApiError(err)); }
      finally { setLoading(false); }
    })();
  }, []);

  const onSave = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await api.put("/cashback/settings", {
        cashback_percentage: parseFloat(form.cashback_percentage),
        min_purchase_amount: parseFloat(form.min_purchase_amount),
        max_cashback_amount: parseFloat(form.max_cashback_amount),
      });
      toast.success("Cashback settings updated");
      refreshUser();
    } catch (err) { toast.error(formatApiError(err, "Could not save")); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="text-slate-400 py-12 text-center" data-testid="cashback-loading">Loading...</div>;

  return (
    <div className="space-y-6 max-w-2xl" data-testid="cashback-settings-page">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: "Outfit" }}>Cashback Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Configure how customers earn cashback at your store.</p>
      </div>
      <form onSubmit={onSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5" data-testid="cashback-form">
        <div className="space-y-1.5">
          <Label>Cashback percentage (%)</Label>
          <Input type="number" step="0.1" min="0" max="100" value={form.cashback_percentage} onChange={(e) => setForm({ ...form, cashback_percentage: e.target.value })} required data-testid="cashback-pct-input" />
          <p className="text-xs text-slate-500">% of each qualifying purchase returned as cashback.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Minimum purchase amount (₹)</Label>
          <Input type="number" step="1" min="0" value={form.min_purchase_amount} onChange={(e) => setForm({ ...form, min_purchase_amount: e.target.value })} required data-testid="cashback-min-input" />
          <p className="text-xs text-slate-500">Purchases below this threshold do not earn cashback.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Maximum cashback per transaction (₹)</Label>
          <Input type="number" step="1" min="0" value={form.max_cashback_amount} onChange={(e) => setForm({ ...form, max_cashback_amount: e.target.value })} required data-testid="cashback-max-input" />
          <p className="text-xs text-slate-500">Caps the cashback award on large purchases.</p>
        </div>
        <Button type="submit" className="bg-emerald-500 hover:bg-emerald-600" disabled={saving} data-testid="cashback-save-btn">{saving ? "Saving..." : "Save settings"}</Button>
      </form>
    </div>
  );
}
