import { useQuery } from "@tanstack/react-query";
import { Layout, PageHeader } from "@/components/layout";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import {
  TrendingUp, ShieldCheck, Building2, AlertTriangle,
  ClipboardList, Users, FileWarning, CheckCircle2, FileDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportPageAsPDF } from "@/lib/export-pdf";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
const API = `${BASE}/api`;

async function apiFetch(path: string) {
  const token = localStorage.getItem("vendora_access");
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("API error");
  return res.json();
}

const CHART_COLORS = {
  blue: "#3b82f6",
  emerald: "#10b981",
  red: "#ef4444",
  amber: "#f59e0b",
  purple: "#8b5cf6",
  cyan: "#06b6d4",
  indigo: "#6366f1",
  rose: "#f43f5e",
};

const RISK_COLORS = ["#10b981", "#f59e0b", "#ef4444"];
const STATUS_COLORS: Record<string, string> = {
  pending: "#f59e0b",
  in_progress: "#3b82f6",
  under_review: "#8b5cf6",
  approved: "#10b981",
  closed: "#06b6d4",
  rejected: "#ef4444",
};
const CATEGORY_COLORS = ["#6366f1", "#3b82f6", "#10b981", "#f59e0b", "#f43f5e", "#8b5cf6"];

const tooltipStyle = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 8,
  color: "hsl(var(--foreground))",
  fontSize: 12,
};

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-[180px] text-muted-foreground">
      <TrendingUp className="w-8 h-8 opacity-20 mb-2" />
      <p className="text-xs">No {label} data yet</p>
    </div>
  );
}

export default function AnalyticsPage() {
  const { data: summary } = useQuery({
    queryKey: ["analytics-summary"],
    queryFn: () => apiFetch("/analytics/summary"),
  });
  const { data: velocity } = useQuery({
    queryKey: ["analytics-velocity"],
    queryFn: () => apiFetch("/analytics/task-velocity"),
  });
  const { data: slaTrend } = useQuery({
    queryKey: ["analytics-sla"],
    queryFn: () => apiFetch("/analytics/sla-trend"),
  });
  const { data: funnel } = useQuery({
    queryKey: ["analytics-funnel"],
    queryFn: () => apiFetch("/analytics/vendor-funnel"),
  });
  const { data: deptPerf } = useQuery({
    queryKey: ["analytics-dept"],
    queryFn: () => apiFetch("/analytics/dept-performance"),
  });
  const { data: riskOverview } = useQuery({
    queryKey: ["analytics-risk"],
    queryFn: () => apiFetch("/analytics/vendor-risk-overview"),
  });

  const riskPieData = riskOverview
    ? [
        { name: "Low Risk", value: riskOverview.low },
        { name: "Medium Risk", value: riskOverview.medium },
        { name: "High Risk", value: riskOverview.high },
      ].filter((d) => d.value > 0)
    : [];

  const taskStatusData = (summary?.tasks?.byStatus ?? []).map((s: any) => ({
    status: s.status.replace(/_/g, " "),
    count: s.count,
    fill: STATUS_COLORS[s.status] ?? "#6b7280",
  }));

  const vendorCategoryData = (summary?.vendors?.byCategory ?? []).map((c: any) => ({
    category: c.category,
    count: c.count,
  }));

  const velocityHasData = (velocity ?? []).some((d: any) => d.created > 0 || d.completed > 0);
  const slaHasData = (slaTrend ?? []).some((d: any) => d.total > 0);
  const deptHasData = (deptPerf ?? []).length > 0;

  const kpiCards = [
    {
      icon: Building2,
      label: "Total Vendors",
      value: summary?.vendors?.total ?? "—",
      sub: `${summary?.vendors?.approved ?? 0} approved`,
      color: "text-indigo-400",
      bg: "bg-indigo-500/10",
    },
    {
      icon: ClipboardList,
      label: "Total Tasks",
      value: summary?.tasks?.total ?? "—",
      sub: `${summary?.tasks?.open ?? 0} open`,
      color: "text-blue-400",
      bg: "bg-blue-500/10",
    },
    {
      icon: CheckCircle2,
      label: "Tasks Completed",
      value: summary?.tasks?.completed ?? "—",
      sub: `${summary?.tasks?.slaBreached ?? 0} SLA breached`,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
    },
    {
      icon: AlertTriangle,
      label: "Overdue Tasks",
      value: summary?.tasks?.overdue ?? "—",
      sub: `${summary?.tasks?.slaBreached ?? 0} breached`,
      color: "text-amber-400",
      bg: "bg-amber-500/10",
    },
    {
      icon: ShieldCheck,
      label: "Low Risk Vendors",
      value: riskOverview?.low ?? "—",
      sub: `of ${riskOverview?.total ?? 0} total`,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
    },
    {
      icon: AlertTriangle,
      label: "High Risk Vendors",
      value: riskOverview?.high ?? "—",
      sub: `${riskOverview?.medium ?? 0} medium risk`,
      color: "text-red-400",
      bg: "bg-red-500/10",
    },
    {
      icon: Users,
      label: "Active Users",
      value: summary?.users?.active ?? "—",
      sub: "platform users",
      color: "text-purple-400",
      bg: "bg-purple-500/10",
    },
    {
      icon: FileWarning,
      label: "Docs Expiring",
      value: summary?.documents?.expiringSoon ?? "—",
      sub: `in next 30 days`,
      color: "text-rose-400",
      bg: "bg-rose-500/10",
    },
  ];

  return (
    <Layout>
      <PageHeader
        title="Analytics"
        subtitle="Advanced insights and performance metrics"
        action={
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 text-xs h-8"
            onClick={() => exportPageAsPDF("analytics-board", "VendoraFlow — Analytics Report")}
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF
          </Button>
        }
      />

      <div id="analytics-board" className="p-6 space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {kpiCards.map(({ icon: Icon, label, value, sub, color, bg }) => (
            <div key={label} className={`rounded-xl border border-border p-4 ${bg} flex items-start gap-3`}>
              <div className="p-2 rounded-lg bg-background/50">
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">{label}</p>
                <p className={`text-2xl font-bold mt-0.5 ${color}`}>{value}</p>
                {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
              </div>
            </div>
          ))}
        </div>

        {/* Vendor & Task breakdown row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Vendor by Category */}
          <div className="border border-border rounded-xl p-4 bg-card">
            <h3 className="text-sm font-semibold text-foreground mb-1">Vendors by Category</h3>
            <p className="text-xs text-muted-foreground mb-4">Distribution of vendors by onboarding category</p>
            {vendorCategoryData.length === 0 ? (
              <EmptyChart label="vendor category" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={vendorCategoryData} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Vendors" radius={[4, 4, 0, 0]}>
                    {vendorCategoryData.map((_: any, i: number) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Task by Status */}
          <div className="border border-border rounded-xl p-4 bg-card">
            <h3 className="text-sm font-semibold text-foreground mb-1">Tasks by Status</h3>
            <p className="text-xs text-muted-foreground mb-4">Current task distribution across all statuses</p>
            {taskStatusData.length === 0 ? (
              <EmptyChart label="task status" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={taskStatusData} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="status" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Tasks" radius={[4, 4, 0, 0]}>
                    {taskStatusData.map((d: any, i: number) => (
                      <Cell key={i} fill={d.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Vendor Onboarding Funnel */}
        <div className="border border-border rounded-xl p-4 bg-card">
          <h3 className="text-sm font-semibold text-foreground mb-1">Vendor Onboarding Funnel</h3>
          <p className="text-xs text-muted-foreground mb-4">Vendors at each approval stage</p>
          {(funnel ?? []).every((d: any) => d.count === 0) ? (
            <EmptyChart label="funnel" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={funnel ?? []} layout="vertical" barSize={14}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
                <YAxis type="category" dataKey="stage" width={90} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} name="Vendors">
                  {(funnel ?? []).map((_: any, index: number) => (
                    <Cell key={index} fill={[CHART_COLORS.amber, CHART_COLORS.blue, CHART_COLORS.purple, CHART_COLORS.emerald, CHART_COLORS.red][index % 5]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Vendor Risk Distribution */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-border rounded-xl p-4 bg-card">
            <h3 className="text-sm font-semibold text-foreground mb-1">Vendor Risk Distribution</h3>
            <p className="text-xs text-muted-foreground mb-4">Breakdown by computed risk score</p>
            {riskPieData.length === 0 ? (
              <EmptyChart label="risk" />
            ) : (
              <>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={riskPieData} cx="50%" cy="50%"
                      innerRadius={55} outerRadius={80}
                      paddingAngle={3} dataKey="value"
                    >
                      {riskPieData.map((_, i) => <Cell key={i} fill={RISK_COLORS[i]} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex justify-center gap-4 mt-2">
                  {riskPieData.map((item, i) => (
                    <div key={item.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <div className="w-2 h-2 rounded-full" style={{ background: RISK_COLORS[i] }} />
                      {item.name} ({item.value})
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Dept Performance */}
          <div className="border border-border rounded-xl p-4 bg-card">
            <h3 className="text-sm font-semibold text-foreground mb-1">Department Performance</h3>
            <p className="text-xs text-muted-foreground mb-4">Task completion & SLA compliance by department</p>
            {!deptHasData ? (
              <EmptyChart label="department" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={deptPerf ?? []} barSize={10}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="department" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} unit="%" />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`${v}%`]} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="completionRate" fill={CHART_COLORS.blue} name="Completion %" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="slaComplianceRate" fill={CHART_COLORS.emerald} name="SLA Compliance %" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Task Velocity */}
        <div className="border border-border rounded-xl p-4 bg-card">
          <h3 className="text-sm font-semibold text-foreground mb-1">Task Velocity (Last 12 Weeks)</h3>
          <p className="text-xs text-muted-foreground mb-4">Created vs Completed vs Rejected per week</p>
          {!velocityHasData ? (
            <EmptyChart label="task velocity" />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={velocity ?? []} barSize={8}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="week" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="created" fill={CHART_COLORS.blue} name="Created" radius={[3, 3, 0, 0]} />
                <Bar dataKey="completed" fill={CHART_COLORS.emerald} name="Completed" radius={[3, 3, 0, 0]} />
                <Bar dataKey="rejected" fill={CHART_COLORS.red} name="Rejected" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* SLA Compliance Trend */}
        <div className="border border-border rounded-xl p-4 bg-card">
          <h3 className="text-sm font-semibold text-foreground mb-1">SLA Compliance Trend</h3>
          <p className="text-xs text-muted-foreground mb-4">On-time completion rate over last 12 weeks (%)</p>
          {!slaHasData ? (
            <EmptyChart label="SLA trend" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={slaTrend ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="week" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} unit="%" />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`${v}%`, "Compliance"]} />
                <Line
                  type="monotone" dataKey="complianceRate" stroke={CHART_COLORS.emerald}
                  strokeWidth={2} dot={{ r: 3, fill: CHART_COLORS.emerald }}
                  name="SLA Compliance"
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </Layout>
  );
}
