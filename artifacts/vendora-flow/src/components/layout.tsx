import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuthStore } from "@/lib/auth";
import { useLogout, useListNotifications } from "@workspace/api-client-react";
import {
  LayoutDashboard, Building2, ClipboardList, FileText,
  Users, Bell, Shield, Settings, LogOut,
  UserCog, BarChart3, AlertTriangle, GitBranch, Zap,
  PanelLeftOpen, PanelLeftClose,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard",         icon: LayoutDashboard, label: "Dashboard"     },
  { href: "/vendors",           icon: Building2,       label: "Vendors"       },
  { href: "/tasks",             icon: ClipboardList,   label: "Tasks"         },
  { href: "/forms",             icon: FileText,        label: "Forms"         },
  { href: "/users",             icon: UserCog,         label: "User Mgmt"     },
  { href: "/departments",       icon: Users,           label: "Departments"   },
  { href: "/reports",           icon: BarChart3,       label: "Reports"       },
  { href: "/escalation",        icon: AlertTriangle,   label: "Escalation"    },
  { href: "/assignment-rules",  icon: Zap,             label: "Auto-Assign"   },
  { href: "/workflow-templates",icon: GitBranch,       label: "Workflows"     },
  { href: "/notifications",     icon: Bell,            label: "Notifications", badge: true },
  { href: "/audit",             icon: Shield,          label: "Audit Logs"    },
  { href: "/settings",          icon: Settings,        label: "Settings"      },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, logout, isAuthenticated } = useAuthStore();
  const [expanded, setExpanded] = useState(false);
  const logoutMutation = useLogout();

  const { data: notifications } = useListNotifications(
    {},
    { query: { refetchInterval: 30000, enabled: isAuthenticated } as any }
  );
  const unreadCount = notifications?.unreadCount ?? 0;

  const handleLogout = () => {
    logoutMutation.mutateAsync().catch(() => {});
    logout();
  };

  const initials = user?.name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) ?? "U";

  return (
    <div className="flex h-screen overflow-hidden bg-[#0a0c12] text-white">
      {/* Sidebar */}
      <aside
        className="flex flex-col bg-[#0f1117] border-r border-white/[0.06] shrink-0 py-3 gap-1 transition-all duration-200"
        style={{ width: expanded ? 208 : 56 }}
      >
        {/* Logo + toggle */}
        <div className={`flex items-center mb-2 px-2 ${expanded ? "gap-2.5" : "justify-center"}`}>
          <div
            className="flex items-center justify-center w-8 h-8 rounded-lg shrink-0"
            style={{ background: "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)" }}
          >
            <Building2 className="w-4 h-4 text-white" />
          </div>
          {expanded && (
            <span className="font-semibold text-[13px] tracking-tight text-white flex-1 truncate">
              VendoraFlow
            </span>
          )}
          <button
            onClick={() => setExpanded(v => !v)}
            className={`p-1.5 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/[0.06] transition-colors shrink-0 ${!expanded ? "mt-1" : ""}`}
            title={expanded ? "Collapse sidebar" : "Expand sidebar"}
          >
            {expanded
              ? <PanelLeftClose className="w-3.5 h-3.5" />
              : <PanelLeftOpen className="w-3.5 h-3.5" />
            }
          </button>
        </div>

        {/* Nav */}
        <div className="flex-1 flex flex-col gap-0.5 w-full px-2 overflow-y-auto">
          {NAV_ITEMS.map(({ href, icon: Icon, label, badge }) => {
            const active = location === href || location.startsWith(href + "/");
            return (
              <Link key={href} href={href}>
                <div className={`relative flex items-center ${expanded ? "" : "justify-center"}`}>
                  {active && (
                    <div
                      className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-0.5 rounded-r"
                      style={{ background: "#3b82f6" }}
                    />
                  )}
                  <div
                    title={!expanded ? label : undefined}
                    className={`relative flex items-center gap-2.5 rounded-lg cursor-pointer transition-all ${
                      expanded ? "w-full px-2.5 py-1.5" : "w-9 h-9 justify-center"
                    } ${
                      active
                        ? "bg-blue-500/15 text-blue-400"
                        : "text-white/30 hover:text-white/70 hover:bg-white/[0.05]"
                    }`}
                  >
                    <Icon className="w-[15px] h-[15px] shrink-0" />
                    {expanded && (
                      <span className="text-[12.5px] font-medium truncate flex-1">{label}</span>
                    )}
                    {badge && unreadCount > 0 && (
                      expanded ? (
                        <span className="ml-auto flex items-center justify-center w-4 h-4 rounded-full bg-blue-500 text-white text-[9px] font-bold">
                          {unreadCount > 9 ? "9+" : unreadCount}
                        </span>
                      ) : (
                        <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-blue-500 text-white text-[8px] font-bold flex items-center justify-center">
                          {unreadCount > 9 ? "9+" : unreadCount}
                        </span>
                      )
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* User footer */}
        <div className={`border-t border-white/[0.06] pt-2 px-2 flex items-center ${expanded ? "gap-2.5" : "justify-center"}`}>
          <div className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-500/20 text-blue-400 text-[10px] font-bold shrink-0">
            {initials}
          </div>
          {expanded && (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-medium text-white/80 truncate">{user?.name}</p>
                <p className="text-[10px] text-white/30 truncate capitalize">
                  {user?.role?.replace(/_/g, " ")}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="p-1 rounded hover:bg-white/[0.06] text-white/25 hover:text-white/60 transition-colors shrink-0"
                title="Logout"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between px-6 py-5 border-b border-white/[0.06]">
      <div>
        <h1 className="text-base font-semibold text-white">{title}</h1>
        {subtitle && <p className="text-sm text-white/40 mt-0.5">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
