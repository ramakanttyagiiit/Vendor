import { Layout, PageHeader } from "@/components/layout";
import {
  useGetDashboardSummary, useGetTaskTrends, useGetVendorStats,
  useGetSlaCompliance, useGetDepartmentTaskStats, useGetRecentActivity
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Building2, ClipboardList, AlertTriangle, CheckCircle2,
  Clock, TrendingUp, Users, FileText, Activity
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";
import { cn } from "@/lib/utils";

const COLORS = ["#3b82f6", "#06b6d4", "#10b981", "#f59e0b", "#a855f7"];

export default function DashboardPage() {
  const { data: summary, isLoading } = useGetDashboardSummary();
  const { data: trends } = useGetTaskTrends();
  const { data: vendorStats } = useGetVendorStats();
  const { data: sla } = useGetSlaCompliance();
  const { data: deptStats } = useGetDepartmentTaskStats();
  const { data: activity } = useGetRecentActivity({ limit: 8 });

  const statCards = [
    { label: "Total Vendors", value: summary?.totalVendors ?? 0, sub: `${summary?.activeVendors ?? 0} active`, icon: Building2, color: "text-blue-500" },
    { label: "Open Tasks", value: summary?.openTasks ?? 0, sub: `${summary?.totalTasks ?? 0} total`, icon: ClipboardList, color: "text-cyan-500" },
    { label: "Pending Approvals", value: summary?.pendingApprovals ?? 0, sub: "awaiting review", icon: Clock, color: "text-amber-500" },
    { label: "Overdue Tasks", value: summary?.overdueTasks ?? 0, sub: `${summary?.slaBreachedCount ?? 0} SLA breached`, icon: AlertTriangle, color: "text-red-500" },
    { label: "Completed Today", value: summary?.completedToday ?? 0, sub: "tasks closed", icon: CheckCircle2, color: "text-emerald-500" },
    { label: "Pending Onboarding", value: summary?.pendingOnboarding ?? 0, sub: "vendors awaiting", icon: Users, color: "text-purple-500" },
    { label: "Total Forms", value: summary?.totalForms ?? 0, sub: "templates", icon: FileText, color: "text-indigo-500" },
    { label: "SLA Compliance", value: sla ? `${sla.overallComplianceRate.toFixed(1)}%` : "—", sub: `${sla?.onTimeCount ?? 0} on-time`, icon: TrendingUp, color: "text-teal-500" },
  ];

  const vendorPieData = vendorStats ? [
    { name: "New", value: vendorStats.newCount },
    { name: "Existing", value: vendorStats.existingCount },
    { name: "Preferred", value: vendorStats.preferredCount },
    { name: "Blacklisted", value: vendorStats.blacklistedCount },
  ].filter(d => d.value > 0) : [];

  return (
    <Layout>
      <PageHeader title="Dashboard" subtitle="Operations overview" />
      <div className="p-6 space-y-6">
        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {statCards.map(({ label, value, sub, icon: Icon, color }) => (
            <Card key={label} className="border border-border">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground font-medium">{label}</p>
                    <p className="text-2xl font-bold text-foreground mt-1">{isLoading ? "—" : value}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
                  </div>
                  <Icon className={cn("w-5 h-5 mt-0.5", color)} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Task trends */}
          <div className="lg:col-span-2">
            <Card className="border border-border">
              <CardHeader className="pb-2 px-4 pt-4">
                <CardTitle className="text-sm font-semibold">Task Activity (30 days)</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={trends ?? []}>
                    <defs>
                      <linearGradient id="created" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="completed" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={d => d.slice(5)} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ fontSize: 12, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                    <Area type="monotone" dataKey="created" stroke="#3b82f6" fill="url(#created)" strokeWidth={1.5} name="Created" />
                    <Area type="monotone" dataKey="completed" stroke="#10b981" fill="url(#completed)" strokeWidth={1.5} name="Completed" />
                    <Area type="monotone" dataKey="rejected" stroke="#ef4444" fill="none" strokeWidth={1.5} strokeDasharray="4 2" name="Rejected" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Vendor categories */}
          <Card className="border border-border">
            <CardHeader className="pb-2 px-4 pt-4">
              <CardTitle className="text-sm font-semibold">Vendor Categories</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {vendorPieData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={vendorPieData} cx="50%" cy="45%" innerRadius={50} outerRadius={75} dataKey="value" paddingAngle={3}>
                      {vendorPieData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 11, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                    <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">No vendor data</div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Department tasks */}
          <Card className="border border-border">
            <CardHeader className="pb-2 px-4 pt-4">
              <CardTitle className="text-sm font-semibold">Tasks by Department</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={deptStats ?? []} barSize={12}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="departmentName" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ fontSize: 11, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                  <Bar dataKey="pending" fill="#3b82f6" name="Pending" radius={[2,2,0,0]} />
                  <Bar dataKey="inProgress" fill="#f59e0b" name="In Progress" radius={[2,2,0,0]} />
                  <Bar dataKey="completed" fill="#10b981" name="Completed" radius={[2,2,0,0]} />
                  <Bar dataKey="overdue" fill="#ef4444" name="Overdue" radius={[2,2,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Recent activity */}
          <Card className="border border-border">
            <CardHeader className="pb-2 px-4 pt-4">
              <CardTitle className="text-sm font-semibold">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent className="px-2 pb-2">
              <div className="space-y-0 max-h-[180px] overflow-y-auto">
                {(activity ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground px-2 py-4 text-center">No activity yet</p>
                ) : (activity ?? []).map((log: any) => (
                  <div key={log.id} className="flex items-start gap-3 px-2 py-2 rounded hover:bg-muted/30 transition-colors">
                    <Activity className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-foreground truncate">{log.description}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {log.userName ?? "System"} · {new Date(log.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
