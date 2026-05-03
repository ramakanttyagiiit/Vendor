import { useState } from "react";
import { Layout, PageHeader } from "@/components/layout";
import { useListNotifications, useMarkNotificationRead, useMarkAllNotificationsRead } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Bell, CheckCheck, Circle, AlertTriangle, RefreshCw, FileWarning } from "lucide-react";
import { cn } from "@/lib/utils";

const BASE_URL = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

export default function NotificationsPage() {
  const { data, isLoading, refetch } = useListNotifications({});
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const [expiryChecking, setExpiryChecking] = useState(false);
  const [expiryResult, setExpiryResult] = useState<{ checked: number; notified: number; webhooksFired: number } | null>(null);
  const [daysAhead, setDaysAhead] = useState(30);

  const notifications = data?.data ?? [];
  const unread = data?.unreadCount ?? 0;

  const handleMarkRead = async (id: number) => {
    await markRead.mutateAsync({ id });
    refetch();
  };

  const handleMarkAll = async () => {
    await markAll.mutateAsync();
    refetch();
  };

  const handleCheckExpiry = async () => {
    setExpiryChecking(true);
    setExpiryResult(null);
    const token = localStorage.getItem("vendora_access");
    try {
      const res = await fetch(`${BASE_URL}/api/notifications/check-expiry?days_ahead=${daysAhead}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setExpiryResult(data);
        refetch();
      }
    } finally {
      setExpiryChecking(false);
    }
  };

  return (
    <Layout>
      <PageHeader
        title="Notifications"
        subtitle={`${unread} unread`}
        action={
          unread > 0 ? (
            <Button variant="outline" size="sm" onClick={handleMarkAll} className="gap-1.5">
              <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
            </Button>
          ) : undefined
        }
      />

      <div className="p-6 space-y-6">
        {/* Document Expiry Check Panel */}
        <div className="border border-border rounded-lg p-4 max-w-xl">
          <div className="flex items-center gap-2 mb-3">
            <FileWarning className="w-4 h-4 text-amber-500" />
            <p className="text-sm font-semibold">Document Expiry Check</p>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            Scan all vendor documents for upcoming expirations and create in-app notifications. If webhooks or email are configured, alerts will also be dispatched automatically.
          </p>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <label className="text-xs text-muted-foreground">Look ahead:</label>
              <select
                value={daysAhead}
                onChange={e => setDaysAhead(Number(e.target.value))}
                className="h-7 text-xs bg-background border border-input rounded px-2 focus:outline-none focus:ring-1 focus:ring-ring"
              >
                {[7, 14, 30, 60, 90].map(d => (
                  <option key={d} value={d}>{d} days</option>
                ))}
              </select>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={expiryChecking}
              onClick={handleCheckExpiry}
            >
              {expiryChecking ? (
                <><RefreshCw className="w-3.5 h-3.5 animate-spin" />Checking...</>
              ) : (
                <><AlertTriangle className="w-3.5 h-3.5 text-amber-500" />Run Expiry Check</>
              )}
            </Button>
          </div>

          {expiryResult && (
            <div className="mt-3 flex flex-wrap gap-3">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/40 rounded-lg">
                <span className="text-xs text-muted-foreground">Documents scanned</span>
                <span className="text-sm font-bold tabular-nums">{expiryResult.checked}</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <span className="text-xs text-amber-400">Notifications created</span>
                <span className="text-sm font-bold text-amber-400 tabular-nums">{expiryResult.notified}</span>
              </div>
              {expiryResult.webhooksFired > 0 && (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 border border-primary/20 rounded-lg">
                  <span className="text-xs text-primary">Webhooks fired</span>
                  <span className="text-sm font-bold text-primary tabular-nums">{expiryResult.webhooksFired}</span>
                </div>
              )}
              {expiryResult.checked === 0 && (
                <p className="text-xs text-emerald-400 flex items-center gap-1">
                  <CheckCheck className="w-3.5 h-3.5" />No documents expiring within {daysAhead} days
                </p>
              )}
            </div>
          )}
        </div>

        {/* Notification list */}
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="border border-border rounded-lg p-4 animate-pulse">
                <div className="h-3 bg-muted rounded w-1/3 mb-2" />
                <div className="h-3 bg-muted rounded w-2/3" />
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="border border-border rounded-lg p-12 text-center">
            <Bell className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">You're all caught up</p>
          </div>
        ) : (
          <div className="border border-border rounded-lg divide-y divide-border overflow-hidden">
            {notifications.map((n: any) => (
              <div
                key={n.id}
                className={cn(
                  "flex items-start gap-3 px-4 py-3 transition-colors cursor-pointer hover:bg-muted/20",
                  !n.isRead && "bg-primary/5"
                )}
                onClick={() => !n.isRead && handleMarkRead(n.id)}
              >
                <div className={cn(
                  "flex items-center justify-center w-7 h-7 rounded-full shrink-0 mt-0.5",
                  n.type === "doc_expiry" ? "bg-amber-500/10" : "bg-primary/10"
                )}>
                  {n.type === "doc_expiry"
                    ? <FileWarning className="w-3.5 h-3.5 text-amber-500" />
                    : <Bell className="w-3.5 h-3.5 text-primary" />
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={cn("text-sm font-medium", !n.isRead && "text-foreground")}>{n.title}</p>
                    {!n.isRead && <Circle className="w-1.5 h-1.5 fill-primary text-primary shrink-0" />}
                    {n.type === "doc_expiry" && (
                      <span className="text-[10px] bg-amber-500/15 text-amber-400 border border-amber-500/25 px-1.5 py-0.5 rounded">Expiry</span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{n.message}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
