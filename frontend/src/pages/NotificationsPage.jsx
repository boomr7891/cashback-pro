import React, { useEffect, useState } from "react";
import api, { formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { fmtDate } from "@/lib/format";
import { Bell, CheckCheck } from "lucide-react";

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/notifications");
      setItems(data.items);
    } catch (err) { toast.error(formatApiError(err)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const markRead = async (id) => {
    try {
      await api.post(`/notifications/${id}/read`);
      setItems(items.map(n => n.id === id ? { ...n, read: true } : n));
    } catch (err) { toast.error(formatApiError(err)); }
  };

  const readAll = async () => {
    try {
      await api.post("/notifications/read-all");
      setItems(items.map(n => ({ ...n, read: true })));
      toast.success("All notifications marked as read");
    } catch (err) { toast.error(formatApiError(err)); }
  };

  return (
    <div className="space-y-6 max-w-3xl" data-testid="notifications-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: "Outfit" }}>Notifications</h1>
          <p className="text-sm text-slate-500 mt-1">Stay on top of every event in your store.</p>
        </div>
        <Button variant="outline" onClick={readAll} data-testid="read-all-btn"><CheckCheck className="w-4 h-4 mr-2" />Mark all read</Button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100" data-testid="notifications-list">
        {loading && <div className="px-6 py-12 text-center text-slate-400" data-testid="notifications-loading">Loading...</div>}
        {!loading && items.length === 0 && <div className="px-6 py-12 text-center text-slate-400" data-testid="notifications-empty">You&apos;re all caught up.</div>}
        {!loading && items.map(n => (
          <div key={n.id} className={`px-6 py-4 flex gap-4 ${n.read ? "" : "bg-emerald-50/40"}`} data-testid={`notification-${n.id}`}>
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${n.read ? "bg-slate-100 text-slate-500" : "bg-emerald-100 text-emerald-600"}`}>
              <Bell className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-3">
                <div className="font-medium text-slate-900">{n.title}</div>
                <div className="text-xs text-slate-400 whitespace-nowrap">{fmtDate(n.created_at)}</div>
              </div>
              <div className="text-sm text-slate-600 mt-0.5">{n.message}</div>
            </div>
            {!n.read && (
              <Button variant="ghost" size="sm" onClick={() => markRead(n.id)} data-testid={`mark-read-${n.id}`}>Mark read</Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
