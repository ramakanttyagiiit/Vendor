import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useListNotifications } from "@workspace/api-client-react";
import { useAuthStore } from "@/lib/auth";
import {
  Bell, X, CheckCheck, AlertTriangle, Clock, FileWarning,
  CheckCircle2, MessageSquare, UserCheck, XCircle, Lock,
  ArrowRight, Circle,
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

async function apiFetch(path: string, options?: RequestInit) {
  const token = localStorage.getItem("vendora_access");
  const res = await fetch(`${BASE}/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...options?.headers },
  });
  if (!res.ok) throw new Error("API error");
  return res.json();
}

type NotifType = {
  icon: React.ElementType;
  color: string;
  bg: string;
  label: string;
};

const TYPE_CONFIG: Record<string, NotifType> = {
  sla_warning:        { icon: Clock,          color: "text-amber-400",   bg: "bg-amber-500/15",   label: "SLA Warning"   },
  sla_breach:         { icon: AlertTriangle,   color: "text-red-400",     bg: "bg-red-500/15",     label: "SLA Breach"    },
  task_comment:       { icon: MessageSquare,   color: "text-blue-400",    bg: "bg-blue-500/15",    label: "Comment"       },
  task_assigned:      { icon: UserCheck,       color: "text-violet-400",  bg: "bg-violet-500/15",  label: "Assigned"      },
  doc_expiry:         { icon: FileWarning,     color: "text-amber-400",   bg: "bg-amber-500/15",   label: "Doc Expiry"    },
  approved:           { icon: CheckCircle2,    color: "text-emerald-400", bg: "bg-emerald-500/15", label: "Approved"      },
  rejected:           { icon: XCircle,         color: "text-red-400",     bg: "bg-red-500/15",     label: "Rejected"      },
  closed:             { icon: Lock,            color: "text-white/40",    bg: "bg-white/[0.07]",   label: "Closed"        },
  auto_closed:        { icon: Lock,            color: "text-white/40",    bg: "bg-white/[0.07]",   label: "Closed"        },
};

function getTypeConfig(type: string): NotifType {
  if (TYPE_CONFIG[type]) return TYPE_CONFIG[type];
  if (type?.includes("approved")) return TYPE_CONFIG.approved;
  if (type?.includes("rejected")) return TYPE_CONFIG.rejected;
  if (type?.includes("closed"))   return TYPE_CONFIG.closed;
  return { icon: Bell, color: "text-blue-400", bg: "bg-blue-500/15", label: "Notice" };
}

function relTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  if (days  > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (mins  > 0) return `${mins}m ago`;
  return "just now";
}

export function NotificationBell() {
  const { isAuthenticated } = useAuthStore();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const { data, refetch } = useListNotifications(
    {},
    { query: { refetchInterval: 30_000, enabled: isAuthenticated } as any }
  );

  const notifications: any[] = (data as any)?.data ?? [];
  const unreadCount: number  = (data as any)?.unreadCount ?? 0;

  const markRead = useMutation({
    mutationFn: (id: number) => apiFetch(`/notifications/${id}/read`, { method: "POST" }),
    onSuccess: () => { refetch(); qc.invalidateQueries({ queryKey: ["listNotifications"] }); },
  });

  const markAll = useMutation({
    mutationFn: () => apiFetch("/notifications/read-all", { method: "POST" }),
    onSuccess: () => { refetch(); qc.invalidateQueries({ queryKey: ["listNotifications"] }); },
  });

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onMouse = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onMouse);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouse);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleClickNotif = (n: any) => {
    if (!n.isRead) markRead.mutate(n.id);
  };

  const preview = notifications.slice(0, 12);
  const hasMore = notifications.length > 12;

  return (
    <div ref={ref} className="fixed top-3 right-4 z-[200]">
      {/* Bell button */}
      <button
        onClick={() => setOpen(v => !v)}
        className={cn(
          "relative w-9 h-9 flex items-center justify-center rounded-xl border transition-all duration-150",
          open
            ? "bg-blue-500/20 border-blue-500/40 text-blue-400"
            : "bg-[#13161f] border-white/[0.10] text-white/40 hover:text-white/70 hover:border-white/[0.18] hover:bg-white/[0.06]"
        )}
        title="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] flex items-center justify-center rounded-full bg-blue-500 text-white text-[9px] font-bold px-0.5 shadow-md shadow-blue-500/40 animate-in zoom-in duration-150">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute top-11 right-0 w-[360px] bg-[#13161f] border border-white/[0.10] rounded-2xl shadow-2xl shadow-black/70 overflow-hidden animate-in slide-in-from-top-2 fade-in duration-150">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.07]">
            <div className="flex items-center gap-2">
              <Bell className="w-3.5 h-3.5 text-white/50" />
              <span className="text-[13px] font-semibold text-white/80">Notifications</span>
              {unreadCount > 0 && (
                <span className="flex items-center justify-center min-w-[20px] h-5 rounded-full bg-blue-500/20 border border-blue-500/30 text-blue-400 text-[10px] font-bold px-1.5">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  onClick={() => markAll.mutate()}
                  disabled={markAll.isPending}
                  className="flex items-center gap-1 text-[11px] text-white/40 hover:text-white/70 px-2 py-1 rounded-lg hover:bg-white/[0.06] transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  All read
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="w-6 h-6 flex items-center justify-center rounded-lg text-white/25 hover:text-white/60 hover:bg-white/[0.06] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-[400px] overflow-y-auto overscroll-contain">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-white/[0.04] border border-white/[0.07]">
                  <Bell className="w-4.5 h-4.5 text-white/20" />
                </div>
                <p className="text-[12px] text-white/30">You're all caught up</p>
              </div>
            ) : (
              preview.map((n: any) => {
                const cfg = getTypeConfig(n.type);
                const Icon = cfg.icon;
                return (
                  <div
                    key={n.id}
                    onClick={() => handleClickNotif(n)}
                    className={cn(
                      "flex items-start gap-3 px-4 py-3 border-b border-white/[0.05] last:border-0 cursor-pointer transition-colors group",
                      n.isRead
                        ? "hover:bg-white/[0.03]"
                        : "bg-blue-500/[0.05] hover:bg-blue-500/[0.09]"
                    )}
                  >
                    {/* Icon */}
                    <div className={cn("w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5", cfg.bg)}>
                      <Icon className={cn("w-3.5 h-3.5", cfg.color)} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={cn(
                          "text-[12.5px] leading-snug font-medium truncate",
                          n.isRead ? "text-white/50" : "text-white/85"
                        )}>
                          {n.title}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] text-white/25 whitespace-nowrap">
                            {relTime(n.createdAt)}
                          </span>
                          {!n.isRead && (
                            <Circle className="w-1.5 h-1.5 fill-blue-400 text-blue-400 shrink-0" />
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-white/35 mt-0.5 line-clamp-2 leading-relaxed">
                        {n.message}
                      </p>
                      <span className={cn(
                        "inline-flex mt-1.5 text-[9.5px] font-semibold px-1.5 py-0.5 rounded-md uppercase tracking-wide",
                        cfg.bg, cfg.color
                      )}>
                        {cfg.label}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
            {hasMore && (
              <div className="px-4 py-2 border-t border-white/[0.05] text-center">
                <span className="text-[11px] text-white/30">
                  +{notifications.length - 12} more — view all below
                </span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-white/[0.07] px-4 py-2.5">
            <Link href="/notifications" onClick={() => setOpen(false)}>
              <div className="flex items-center justify-center gap-1.5 text-[12px] text-white/40 hover:text-white/70 transition-colors py-1 rounded-lg hover:bg-white/[0.05] cursor-pointer">
                View all notifications
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
