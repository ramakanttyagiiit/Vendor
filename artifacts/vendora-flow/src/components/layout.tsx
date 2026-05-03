import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { useAuthStore } from "@/lib/auth";
import { useThemeStore } from "@/lib/theme";
import { useLogout, useListNotifications } from "@workspace/api-client-react";
import { GlobalSearch } from "@/components/global-search";
import { NotificationBell } from "@/components/notification-bell";
import { useToast } from "@/hooks/use-toast";
import {
  LayoutDashboard, Building2, ClipboardList, FileText,
  Users, Bell, Shield, Settings, LogOut,
  UserCog, BarChart3, AlertTriangle, GitBranch, Zap,
  PanelLeftOpen, PanelLeftClose, Search, Sun, Moon,
  LineChart, BookOpen, Code2, UserCircle2,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard",          icon: LayoutDashboard, label: "Dashboard"     },
  { href: "/vendors",            icon: Building2,       label: "Vendors"       },
  { href: "/tasks",              icon: ClipboardList,   label: "Tasks"         },
  { href: "/forms",              icon: FileText,        label: "Forms"         },
  { href: "/users",              icon: UserCog,         label: "User Mgmt"     },
  { href: "/departments",        icon: Users,           label: "Departments"   },
  { href: "/analytics",          icon: LineChart,       label: "Analytics"     },
  { href: "/reports",            icon: BarChart3,       label: "Reports"       },
  { href: "/escalation",         icon: AlertTriangle,   label: "Escalation"    },
  { href: "/assignment-rules",   icon: Zap,             label: "Auto-Assign"   },
  { href: "/workflow-templates", icon: GitBranch,       label: "Workflows"     },
  { href: "/notifications",      icon: Bell,            label: "Notifications", badge: true },
  { href: "/audit",              icon: Shield,          label: "Audit Logs"    },
  { href: "/settings",           icon: Settings,        label: "Settings"      },
  { href: "/help",               icon: BookOpen,        label: "User Manual"   },
  { href: "/developer",          icon: Code2,           label: "Dev Guide"     },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, logout, isAuthenticated } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const [expanded, setExpanded] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const logoutMutation = useLogout();
  const { toast } = useToast();

  const { data: notifications } = useListNotifications(
    {},
    { query: { refetchInterval: 30000, enabled: isAuthenticated } as any }
  );
  const unreadCount = notifications?.unreadCount ?? 0;

  const seenIdsRef = useRef<Set<number>>(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    const items: any[] = (notifications as any)?.data ?? [];
    if (!items.length) return;

    if (!initializedRef.current) {
      items.forEach((n: any) => seenIdsRef.current.add(n.id));
      initializedRef.current = true;
      return;
    }

    const newItems = items.filter((n: any) => !seenIdsRef.current.has(n.id) && !n.isRead);
    if (!newItems.length) return;

    newItems.forEach((n: any) => seenIdsRef.current.add(n.id));

    if (newItems.length === 1) {
      toast({
        title: newItems[0].title,
        description: newItems[0].message,
        duration: 5000,
      });
    } else {
      toast({
        title: `${newItems.length} new notifications`,
        description: newItems.map((n: any) => n.title).join(" · "),
        duration: 6000,
      });
    }
  }, [notifications]);

  const handleLogout = () => {
    logoutMutation.mutateAsync().catch(() => {});
    logout();
  };

  const initials = user?.name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) ?? "U";

  // Cmd/Ctrl+K global shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Sidebar */}
      <aside
        className="flex flex-col bg-sidebar border-r border-sidebar-border shrink-0 py-3 gap-1 transition-all duration-200"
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
            <span className="font-semibold text-[13px] tracking-tight text-sidebar-foreground flex-1 truncate">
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

        {/* Search button */}
        <div className="px-2 mb-1">
          <button
            onClick={() => setSearchOpen(true)}
            title="Search (⌘K)"
            className={`flex items-center gap-2.5 w-full rounded-lg transition-colors text-white/30 hover:text-white/70 hover:bg-white/[0.06] ${
              expanded ? "px-2.5 py-2" : "w-9 h-9 justify-center"
            }`}
          >
            <Search className="w-[15px] h-[15px] shrink-0" />
            {expanded && (
              <span className="flex-1 text-left text-[12.5px] font-medium truncate">Search</span>
            )}
            {expanded && (
              <kbd className="text-[9px] border border-white/10 rounded px-1 py-0.5 font-mono text-white/20">⌘K</kbd>
            )}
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
        <div className={`border-t border-sidebar-border pt-2 px-2 flex flex-col gap-1`}>
          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className={`flex items-center gap-2.5 rounded-lg transition-colors text-white/30 hover:text-white/70 hover:bg-white/[0.06] ${
              expanded ? "px-2.5 py-2" : "w-9 h-9 justify-center mx-auto"
            }`}
          >
            {theme === "dark"
              ? <Sun className="w-[15px] h-[15px] shrink-0" />
              : <Moon className="w-[15px] h-[15px] shrink-0" />
            }
            {expanded && (
              <span className="text-[12.5px] font-medium truncate flex-1">
                {theme === "dark" ? "Light mode" : "Dark mode"}
              </span>
            )}
          </button>

          {/* User row */}
          <div className={`flex items-center ${expanded ? "gap-2.5" : "justify-center"}`}>
            <Link href="/profile">
              <div
                className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-500/20 text-blue-400 text-[10px] font-bold shrink-0 cursor-pointer hover:bg-blue-500/30 transition-colors"
                title="My Profile"
              >
                {initials}
              </div>
            </Link>
            {expanded && (
              <>
                <Link href="/profile" className="flex-1 min-w-0 group">
                  <p className="text-[12px] font-medium text-white/80 truncate group-hover:text-white/100 transition-colors">{user?.name}</p>
                  <p className="text-[10px] text-white/30 truncate capitalize group-hover:text-white/50 transition-colors">
                    {user?.role?.replace(/_/g, " ")}
                  </p>
                </Link>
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

          {/* Profile link (collapsed sidebar) */}
          {!expanded && (
            <Link href="/profile">
              <div
                className="flex items-center justify-center w-9 h-9 rounded-lg mx-auto text-white/25 hover:text-white/60 hover:bg-white/[0.06] transition-colors cursor-pointer"
                title="My Profile"
              >
                <UserCircle2 className="w-[15px] h-[15px]" />
              </div>
            </Link>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>

      {/* Global search overlay */}
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Persistent notification bell (top-right, always visible) */}
      <NotificationBell />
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
    <div className="flex items-center justify-between pl-6 pr-16 py-4 border-b border-border">
      <div>
        <h1 className="text-base font-semibold text-foreground">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
