import React, { useEffect, useState } from "react";
import api, { formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({ business_name: "", owner_name: "", phone: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) setForm({ business_name: user.business_name || "", owner_name: user.owner_name || "", phone: user.phone || "" });
  }, [user]);

  const onSave = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await api.put("/profile", form);
      toast.success("Profile updated");
      refreshUser();
    } catch (err) { toast.error(formatApiError(err)); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6 max-w-2xl" data-testid="profile-page">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: "Outfit" }}>Profile</h1>
        <p className="text-sm text-slate-500 mt-1">Your merchant account details.</p>
      </div>
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-semibold text-xl">
          {(user?.business_name || "M").slice(0, 2).toUpperCase()}
        </div>
        <div>
          <div className="font-semibold text-slate-900 text-lg" style={{ fontFamily: "Outfit" }}>{user?.business_name}</div>
          <div className="text-sm text-slate-500">{user?.email}</div>
          <div className="text-xs text-slate-400 mt-0.5">Merchant ID: {user?.id?.slice(0, 8)}</div>
        </div>
      </div>
      <form onSubmit={onSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5" data-testid="profile-form">
        <div className="space-y-1.5"><Label>Business name</Label>
          <Input required value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} data-testid="profile-business-input" />
        </div>
        <div className="space-y-1.5"><Label>Owner name</Label>
          <Input value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} data-testid="profile-owner-input" />
        </div>
        <div className="space-y-1.5"><Label>Phone</Label>
          <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} data-testid="profile-phone-input" />
        </div>
        <Button type="submit" className="bg-emerald-500 hover:bg-emerald-600" disabled={saving} data-testid="profile-save-btn">{saving ? "Saving..." : "Save changes"}</Button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl p-6" data-testid="profile-webhook-card">
        <h3 className="text-lg font-semibold text-slate-900 mb-1" style={{ fontFamily: "Outfit" }}>Webhook endpoint</h3>
        <p className="text-sm text-slate-500 mb-3">Send POS / payment gateway transactions to this URL to credit cashback automatically.</p>
        <code className="block bg-slate-900 text-emerald-300 text-xs px-4 py-3 rounded-lg overflow-x-auto" data-testid="webhook-url">
          POST {process.env.REACT_APP_BACKEND_URL}/api/webhooks/transaction
        </code>
        <p className="text-xs text-slate-500 mt-2">Body: <code className="text-slate-700">{`{ "merchant_id": "${user?.id}", "customer_name": "...", "amount": 100, "payment_method": "qr" }`}</code></p>
      </div>
    </div>
  );
}
