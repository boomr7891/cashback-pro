import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AuthShell from "@/components/AuthShell";
import api, { formatApiError } from "@/lib/api";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(params.get("token") || "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { token, new_password: password });
      toast.success("Password reset successfully");
      navigate("/login");
    } catch (err) {
      toast.error(formatApiError(err, "Could not reset password"));
    } finally { setLoading(false); }
  };

  return (
    <AuthShell
      title="Reset password"
      subtitle="Paste your reset token and choose a new password."
      footer={<><Link to="/login" className="text-emerald-600 font-medium hover:underline" data-testid="link-back-login">Back to sign in</Link></>}
    >
      <form onSubmit={onSubmit} className="space-y-4" data-testid="reset-form">
        <div className="space-y-1.5">
          <Label>Reset token</Label>
          <Input value={token} onChange={(e) => setToken(e.target.value)} required data-testid="reset-token-input" />
        </div>
        <div className="space-y-1.5">
          <Label>New password (min 6)</Label>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required data-testid="reset-password-input" />
        </div>
        <Button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-600 text-white" disabled={loading} data-testid="reset-submit-button">
          {loading ? "Resetting..." : "Reset password"}
        </Button>
      </form>
    </AuthShell>
  );
}
