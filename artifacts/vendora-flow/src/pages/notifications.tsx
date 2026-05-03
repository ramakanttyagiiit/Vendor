import { Layout, PageHeader } from "@/components/layout";
import { useListNotifications, useMarkNotificationRead, useMarkAllNotificationsRead } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Bell, CheckCheck, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

export default function NotificationsPage() {
  const { data, isLoading, refetch } = useListNotifications({});
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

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

      <div className="p-6">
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
                <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 shrink-0 mt-0.5">
                  <Bell className="w-3.5 h-3.5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={cn("text-sm font-medium", !n.isRead && "text-foreground")}>{n.title}</p>
                    {!n.isRead && <Circle className="w-1.5 h-1.5 fill-primary text-primary shrink-0" />}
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
