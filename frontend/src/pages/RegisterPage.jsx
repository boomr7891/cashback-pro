import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AuthShell from "@/components/AuthShell";
import { useAuth } from "@/context/AuthContext";
import { formatApiError } from "@/lib/api";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ business_name: "", email: "", password: "", owner_name: "", phone: "" });
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(form);
      toast.success("Account created!");
      navigate("/dashboard");
    } catch (err) {
      toast.error(formatApiError(err, "Registration failed"));
    } finally { setLoading(false); }
  };

  return (
    <AuthShell
      title="Create your merchant account"
      subtitle="Start running cashback in minutes. No credit card required."
      footer={<>Already have an account? <Link to="/login" className="text-emerald-600 font-medium hover:underline" data-testid="link-login">Sign in</Link></>}
    >
      <form onSubmit={onSubmit} className="space-y-4" data-testid="register-form">
        <div className="space-y-1.5">
          <Label>Business name</Label>
          <Input value={form.business_name} onChange={set("business_name")} required data-testid="register-business-input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Owner name</Label>
            <Input value={form.owner_name} onChange={set("owner_name")} data-testid="register-owner-input" />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={form.phone} onChange={set("phone")} data-testid="register-phone-input" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Email</Label>
          <Input type="email" value={form.email} onChange={set("email")} required data-testid="register-email-input" />
        </div>
        <div className="space-y-1.5">
          <Label>Password (min 6 chars)</Label>
          <Input type="password" value={form.password} onChange={set("password")} minLength={6} required data-testid="register-password-input" />
        </div>
        <Button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-600 text-white" disabled={loading} data-testid="register-submit-button">
          {loading ? "Creating..." : "Create account"}
        </Button>
      </form>
    </AuthShell>
  );
}
