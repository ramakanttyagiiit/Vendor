import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuthStore } from "@/lib/auth";
import { useLogout, useListNotifications } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Building2, ClipboardList, FileText,
  Users, Bell, Shield, Settings, LogOut, Menu, X,
  UserCog, BarChart3, AlertTriangle, GitBranch, Zap
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const NAV_ITEMS = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/vendors", icon: Building2, label: "Vendors" },
  { href: "/tasks", icon: ClipboardList, label: "Tasks" },
  { href: "/forms", icon: FileText, label: "Forms" },
  { href: "/users", icon: UserCog, label: "User Mgmt" },
  { href: "/departments", icon: Users, label: "Departments" },
  { href: "/reports", icon: BarChart3, label: "Reports" },
  { href: "/escalation", icon: AlertTriangle, label: "Escalation" },
  { href: "/assignment-rules", icon: Zap, label: "Auto-Assign" },
  { href: "/workflow-templates", icon: GitBranch, label: "Workflows" },
  { href: "/notifications", icon: Bell, label: "Notifications", badge: true },
  { href: "/audit", icon: Shield, label: "Audit Logs" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, logout, isAuthenticated } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(true);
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
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <aside className={cn(
        "flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-200 shrink-0",
        sidebarOpen ? "w-56" : "w-14"
      )}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-3 py-4 border-b border-sidebar-border">
          <div className="flex items-center justify-center w-8 h-8 rounded bg-primary shrink-0">
            <Building2 className="w-4 h-4 text-white" />
          </div>
          {sidebarOpen && (
            <span className="font-bold text-sm tracking-tight truncate">VendoraFlow</span>
          )}
          <button
            onClick={() => setSidebarOpen(v => !v)}
            className="ml-auto p-1 rounded hover:bg-sidebar-accent transition-colors"
          >
            {sidebarOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-2 overflow-y-auto">
          {NAV_ITEMS.map(({ href, icon: Icon, label, badge }) => {
            const active = location === href || location.startsWith(href + "/");
            return (
              <Link key={href} href={href}>
                <a className={cn(
                  "flex items-center gap-3 px-3 py-2 mx-1 my-0.5 rounded text-sm font-medium transition-colors relative",
                  active
                    ? "bg-sidebar-accent text-sidebar-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )}>
                  <Icon className="w-4 h-4 shrink-0" />
                  {sidebarOpen && <span className="truncate">{label}</span>}
                  {badge && unreadCount > 0 && (
                    <span className={cn(
                      "flex items-center justify-center rounded-full bg-primary text-white text-xs font-semibold",
                      sidebarOpen
                        ? "ml-auto w-4 h-4"
                        : "absolute top-0.5 right-0.5 w-3.5 h-3.5 text-[9px]"
                    )}>
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </a>
              </Link>
            );
          })}
        </nav>

        {/* User */}
        <div className="border-t border-sidebar-border p-2">
          <div className="flex items-center gap-2 px-1 py-1.5 rounded">
            <Avatar className="w-7 h-7 shrink-0">
              <AvatarFallback className="bg-primary text-white text-xs">{initials}</AvatarFallback>
            </Avatar>
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">{user?.name}</p>
                <p className="text-[10px] text-sidebar-foreground/50 truncate capitalize">
                  {user?.role?.replace(/_/g, " ")}
                </p>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="p-1 rounded hover:bg-sidebar-accent/50 text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors"
              title="Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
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
    <div className="flex items-start justify-between px-6 py-5 border-b border-border">
      <div>
        <h1 className="text-lg font-semibold text-foreground">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
