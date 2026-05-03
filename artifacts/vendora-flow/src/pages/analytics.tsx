import { useQuery } from "@tanstack/react-query";
import { Layout, PageHeader } from "@/components/layout";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { TrendingUp, ShieldCheck, Building2, AlertTriangle } from "lucide-react";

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
};

const RISK_COLORS = ["#10b981", "#f59e0b", "#ef4444"];

const tooltipStyle = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 8,
  color: "hsl(var(--foreground))",
  fontSize: 12,
};

export default function AnalyticsPage() {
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
      ]
    : [];

  const kpiCards = [
    {
      icon: TrendingUp,
      label: "Avg SLA Compliance",
      value: slaTrend
        ? `${(
            slaTrend.reduce((a: number, d: any) => a + d.complianceRate, 0) /
            slaTrend.length
          ).toFixed(1)}%`
        : "—",
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
    },
    {
      icon: Building2,
      label: "Total Vendors (funnel)",
      value: funnel
        ? String(funnel.reduce((a: number, s: any) => Math.max(a, s.count), 0))
        : "—",
      color: "text-blue-400",
      bg: "bg-blue-500/10",
    },
    {
      icon: ShieldCheck,
      label: "Low Risk Vendors",
      value: riskOverview ? String(riskOverview.low) : "—",
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
    },
    {
      icon: AlertTriangle,
      label: "High Risk Vendors",
      value: riskOverview ? String(riskOverview.high) : "—",
      color: "text-red-400",
      bg: "bg-red-500/10",
    },
  ];

  return (
    <Layout>
      <PageHeader title="Analytics" subtitle="Advanced insights and performance metrics" />

      <div className="p-6 space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {kpiCards.map(({ icon: Icon, label, value, color, bg }) => (
            <div key={label} className={`rounded-xl border border-border p-4 ${bg} flex items-start gap-3`}>
              <div className={`p-2 rounded-lg bg-background/50`}>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">{label}</p>
                <p className={`text-2xl font-bold mt-0.5 ${color}`}>{value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Task Velocity (12 weeks) */}
        <div className="border border-border rounded-xl p-4 bg-card">
          <h3 className="text-sm font-semibold text-foreground mb-1">Task Velocity (Last 12 Weeks)</h3>
          <p className="text-xs text-muted-foreground mb-4">Created vs Completed vs Rejected per week</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={velocity ?? []} barSize={8}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="week" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="created" fill={CHART_COLORS.blue} name="Created" radius={[3,3,0,0]} />
              <Bar dataKey="completed" fill={CHART_COLORS.emerald} name="Completed" radius={[3,3,0,0]} />
              <Bar dataKey="rejected" fill={CHART_COLORS.red} name="Rejected" radius={[3,3,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* SLA Compliance Trend */}
        <div className="border border-border rounded-xl p-4 bg-card">
          <h3 className="text-sm font-semibold text-foreground mb-1">SLA Compliance Trend</h3>
          <p className="text-xs text-muted-foreground mb-4">On-time completion rate over last 12 weeks (%)</p>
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
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Vendor Onboarding Funnel */}
          <div className="border border-border rounded-xl p-4 bg-card">
            <h3 className="text-sm font-semibold text-foreground mb-1">Vendor Onboarding Funnel</h3>
            <p className="text-xs text-muted-foreground mb-4">Vendors by approval stage</p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={funnel ?? []} layout="vertical" barSize={12}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis type="category" dataKey="stage" width={80} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" radius={[0,4,4,0]} name="Vendors">
                  {(funnel ?? []).map((_: any, index: number) => (
                    <Cell key={index} fill={[CHART_COLORS.amber, CHART_COLORS.blue, CHART_COLORS.purple, CHART_COLORS.emerald, CHART_COLORS.red][index % 5]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Vendor Risk Distribution */}
          <div className="border border-border rounded-xl p-4 bg-card">
            <h3 className="text-sm font-semibold text-foreground mb-1">Vendor Risk Distribution</h3>
            <p className="text-xs text-muted-foreground mb-4">Breakdown by computed risk level</p>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={riskPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                  labelLine={false}
                >
                  {riskPieData.map((_, i) => (
                    <Cell key={i} fill={RISK_COLORS[i]} />
                  ))}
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
          </div>
        </div>

        {/* Department Performance */}
        <div className="border border-border rounded-xl p-4 bg-card">
          <h3 className="text-sm font-semibold text-foreground mb-1">Department Performance</h3>
          <p className="text-xs text-muted-foreground mb-4">Task completion & SLA compliance by department</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={deptPerf ?? []} barSize={10}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="department" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} unit="%" />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`${v}%`]} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="completionRate" fill={CHART_COLORS.blue} name="Completion Rate" radius={[3,3,0,0]} />
              <Bar dataKey="slaComplianceRate" fill={CHART_COLORS.emerald} name="SLA Compliance" radius={[3,3,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Layout>
  );
}
