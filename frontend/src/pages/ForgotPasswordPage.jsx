import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AuthShell from "@/components/AuthShell";
import api, { formatApiError } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/forgot-password", { email });
      toast.success("Reset link generated");
      if (data.reset_token) setToken(data.reset_token);
    } catch (err) {
      toast.error(formatApiError(err, "Could not generate reset link"));
    } finally { setLoading(false); }
  };

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your email and we'll generate a reset link for you."
      footer={<><Link to="/login" className="text-emerald-600 font-medium hover:underline" data-testid="link-back-login">Back to sign in</Link></>}
    >
      <form onSubmit={onSubmit} className="space-y-4" data-testid="forgot-form">
        <div className="space-y-1.5">
          <Label>Email</Label>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required data-testid="forgot-email-input" />
        </div>
        <Button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-600 text-white" disabled={loading} data-testid="forgot-submit-button">
          {loading ? "Generating..." : "Send reset link"}
        </Button>
        {token && (
          <div className="mt-4 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800 break-all" data-testid="forgot-reset-token-box">
            <div className="font-semibold mb-1">Demo reset token (would be emailed in production):</div>
            <Link to={`/reset-password?token=${token}`} className="underline">{token}</Link>
          </div>
        )}
      </form>
    </AuthShell>
  );
}
