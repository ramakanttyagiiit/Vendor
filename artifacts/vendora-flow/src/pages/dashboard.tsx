import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { GlobalSearch } from "@/components/global-search";
import {
  useGetDashboardSummary, useGetTaskTrends, useGetVendorStats,
  useGetSlaCompliance, useGetDepartmentTaskStats, useListTasks,
} from "@workspace/api-client-react";
import {
  TrendingUp, TrendingDown, Search, CheckCircle2,
  Clock, ChevronRight, Building2, FileDown,
} from "lucide-react";
import { exportPageAsPDF } from "@/lib/export-pdf";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { Link } from "wouter";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

async function apiFetch(path: string) {
  const token = localStorage.getItem("vendora_access");
  const res = await fetch(`${BASE}/api${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error("API error");
  return res.json();
}

const PIE_COLORS = ["#3b82f6", "#06b6d4", "#10b981", "#ef4444"];

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  open:        { label: "Pending",     color: "#6366f1", bg: "#6366f118" },
  in_progress: { label: "In Progress", color: "#f59e0b", bg: "#f59e0b18" },
  overdue:     { label: "Overdue",     color: "#ef4444", bg: "#ef444418" },
  completed:   { label: "Completed",   color: "#10b981", bg: "#10b98118" },
  pending_approval: { label: "Approval", color: "#f59e0b", bg: "#f59e0b18" },
};

const PRIORITY_COLOR: Record<string, string> = {
  high: "#ef4444", medium: "#f59e0b", low: "#10b981", critical: "#f43f5e",
};

const CATEGORY_STYLE: Record<string, { label: string; color: string; bg: string }> = {
  new:       { label: "New",       color: "#3b82f6", bg: "rgba(59,130,246,0.12)" },
  existing:  { label: "Existing",  color: "#10b981", bg: "rgba(16,185,129,0.12)" },
  preferred: { label: "Preferred", color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
  blacklisted:{ label: "Blacklisted", color: "#ef4444", bg: "rgba(239,68,68,0.12)" },
};

const PIPELINE_STAGES = [
  { key: "ops",     label: "Ops Review"     },
  { key: "legal",   label: "Legal Review"   },
  { key: "finance", label: "Finance Review" },
];

function Spark({ data, color }: { data: number[]; color: string }) {
  if (!data.length) return null;
  const min = Math.min(...data), max = Math.max(...data), range = max - min || 1;
  const W = 88, H = 30;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * W;
    const y = H - ((v - min) / range) * (H - 4) - 2;
    return `${x},${y}`;
  }).join(" ");
  const lastV = data[data.length - 1];
  const lx = W;
  const ly = H - ((lastV - min) / range) * (H - 4) - 2;
  const id = `spk-${color.replace("#", "")}`;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.25} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points={`0,${H} ${pts} ${W},${H}`} fill={`url(#${id})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5}
        strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r={2.5} fill={color} />
    </svg>
  );
}

function PipelineRow({ vendor }: { vendor: any }) {
  const cat = CATEGORY_STYLE[vendor.category] ?? CATEGORY_STYLE.new;
  const currentIdx = PIPELINE_STAGES.findIndex(s => s.key === vendor.approvalStep);

  return (
    <Link href={`/vendors/${vendor.id}`}>
      <div className="flex items-center gap-4 px-5 py-3 hover:bg-white/[0.03] transition-colors cursor-pointer border-b border-white/[0.04] last:border-0">
        {/* Icon + name */}
        <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: "rgba(99,102,241,0.15)" }}>
          <Building2 className="w-3.5 h-3.5" style={{ color: "#6366f1" }} />
        </div>

        <div className="w-36 shrink-0">
          <p className="text-[12px] font-semibold text-white/85 truncate">{vendor.companyName}</p>
          <p className="text-[10px] text-white/30 font-mono">{vendor.vendorId}</p>
        </div>

        <span className="shrink-0 text-[9px] font-semibold px-1.5 py-0.5 rounded-full"
          style={{ color: cat.color, background: cat.bg }}>
          {cat.label}
        </span>

        {/* Pipeline stepper */}
        <div className="flex-1 flex items-center gap-0">
          {PIPELINE_STAGES.map((stage, idx) => {
            const done = idx < currentIdx;
            const active = idx === currentIdx;
            const pending = idx > currentIdx;
            return (
              <div key={stage.key} className="flex items-center flex-1">
                {/* Connector line before */}
                {idx > 0 && (
                  <div className="flex-1 h-px mx-1" style={{
                    background: done || active
                      ? "linear-gradient(90deg, #6366f1, #6366f1aa)"
                      : "rgba(255,255,255,0.07)"
                  }} />
                )}
                {/* Step node */}
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold transition-all"
                    style={
                      done   ? { background: "#6366f1", color: "#fff" }
                    : active ? { background: "#f59e0b", color: "#fff", boxShadow: "0 0 0 3px rgba(245,158,11,0.2)" }
                    : pending ? { background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.2)" }
                    : {}
                    }
                  >
                    {done ? <CheckCircle2 className="w-3 h-3" /> : idx + 1}
                  </div>
                  <span className="text-[8.5px] whitespace-nowrap"
                    style={{ color: active ? "#f59e0b" : done ? "#6366f1" : "rgba(255,255,255,0.2)" }}>
                    {stage.label}
                  </span>
                </div>
                {/* Connector line after last */}
                {idx === PIPELINE_STAGES.length - 1 && (
                  <div className="flex-1 h-px mx-1" style={{
                    background: currentIdx >= PIPELINE_STAGES.length
                      ? "#6366f1"
                      : "rgba(255,255,255,0.07)"
                  }} />
                )}
              </div>
            );
          })}
          {/* Final approved node */}
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className="w-5 h-5 rounded-full flex items-center justify-center text-[9px]"
              style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.2)" }}>
              ✓
            </div>
            <span className="text-[8.5px] text-white/20 whitespace-nowrap">Approved</span>
          </div>
        </div>

        {/* Days badge */}
        <div className="shrink-0 flex items-center gap-1 text-[10px]"
          style={{ color: vendor.daysInPipeline > 7 ? "#ef4444" : "rgba(255,255,255,0.35)" }}>
          <Clock className="w-3 h-3" />
          {vendor.daysInPipeline === 0 ? "Today" : `${vendor.daysInPipeline}d`}
        </div>

        <ChevronRight className="w-3 h-3 text-white/20 shrink-0" />
      </div>
    </Link>
  );
}

export default function DashboardPage() {
  const [searchOpen, setSearchOpen] = useState(false);
  const { data: summary, isLoading } = useGetDashboardSummary();
  const { data: trends } = useGetTaskTrends();
  const { data: vendorStats } = useGetVendorStats();
  const { data: sla } = useGetSlaCompliance();
  const { data: deptStats } = useGetDepartmentTaskStats();
  const { data: tasksData } = useListTasks({ limit: 5, sort: "due_date" } as any);
  const { data: pipeline } = useQuery({
    queryKey: ["dashboard-onboarding-progress"],
    queryFn: () => apiFetch("/dashboard/onboarding-progress"),
    refetchInterval: 60_000,
  });

  const trendItems = (trends ?? []).slice(-8);
  const createdSpark = trendItems.map((t: any) => t.created ?? 0);
  const completedSpark = trendItems.map((t: any) => t.completed ?? 0);
  const defaultSpark = [5, 7, 6, 9, 8, 10, 9, 11];

  const slaRate = sla?.overallComplianceRate ?? 0;
  const slaSpark = [slaRate - 4, slaRate - 3, slaRate - 2, slaRate - 1, slaRate - 1, slaRate, slaRate, slaRate].map(Math.max.bind(null, 0));

  const statCards = [
    {
      label: "Total Vendors",    value: isLoading ? "—" : String(summary?.totalVendors ?? 0),
      sub: `${summary?.activeVendors ?? 0} active`,
      up: true,  delta: "+4", accent: "#3b82f6",
      spark: defaultSpark,
    },
    {
      label: "Open Tasks",       value: isLoading ? "—" : String(summary?.openTasks ?? 0),
      sub: `${summary?.totalTasks ?? 0} total`,
      up: false, delta: "-6", accent: "#06b6d4",
      spark: createdSpark.length ? createdSpark : defaultSpark,
    },
    {
      label: "Pending Approvals",value: isLoading ? "—" : String(summary?.pendingApprovals ?? 0),
      sub: "awaiting review",
      up: null, delta: "",    accent: "#f59e0b",
      spark: defaultSpark,
    },
    {
      label: "Overdue Tasks",    value: isLoading ? "—" : String(summary?.overdueTasks ?? 0),
      sub: `${summary?.slaBreachedCount ?? 0} SLA breached`,
      up: false, delta: "",   accent: "#ef4444",
      spark: [...defaultSpark].reverse(),
    },
    {
      label: "Done Today",       value: isLoading ? "—" : String(summary?.completedToday ?? 0),
      sub: "tasks closed",
      up: true,  delta: "+8", accent: "#10b981",
      spark: completedSpark.length ? completedSpark : defaultSpark,
    },
    {
      label: "SLA Compliance",   value: isLoading ? "—" : `${slaRate.toFixed(1)}%`,
      sub: `${sla?.onTimeCount ?? 0} on-time`,
      up: true,  delta: "",   accent: "#14b8a6",
      spark: slaSpark.length ? slaSpark : defaultSpark,
    },
  ];

  const vendorPieData = vendorStats ? [
    { name: "New",        value: vendorStats.newCount       },
    { name: "Existing",   value: vendorStats.existingCount  },
    { name: "Preferred",  value: vendorStats.preferredCount },
    { name: "Blacklisted",value: vendorStats.blacklistedCount },
  ].filter(d => d.value > 0) : [];

  const chartData = (trends ?? []).slice(-8).map((t: any) => ({
    d: t.date ? t.date.slice(5) : "",
    c: t.created ?? 0,
    d2: t.completed ?? 0,
  }));

  const tasks = (tasksData as any)?.tasks ?? (tasksData as any)?.data ?? tasksData ?? [];
  const pipelineVendors: any[] = Array.isArray(pipeline) ? pipeline : [];

  return (
    <Layout>
      {/* Top bar */}
      <div className="flex items-center gap-4 pl-6 pr-16 py-3.5 border-b border-white/[0.06] sticky top-0 z-10 bg-[#0a0c12]">
        <div className="flex-1">
          <div className="flex items-center gap-1.5 text-[11px] text-white/30">
            <span>VendoraFlow</span>
            <span className="text-white/15">›</span>
            <span className="text-white/60 font-medium">Dashboard</span>
          </div>
          <h1 className="text-[16px] font-semibold text-white mt-0.5">Operations Overview</h1>
        </div>
        <button
          onClick={() => exportPageAsPDF("dashboard-board", "VendoraFlow — Dashboard Report")}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] border border-white/[0.08] hover:bg-white/[0.08] hover:border-white/[0.14] transition-colors cursor-pointer group text-[12px] text-white/40 hover:text-white/60"
        >
          <FileDown className="w-3.5 h-3.5" />
          Export PDF
        </button>
        <button
          onClick={() => setSearchOpen(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.05] border border-white/[0.08] w-52 hover:bg-white/[0.08] hover:border-white/[0.14] transition-colors cursor-pointer group"
        >
          <Search className="w-3.5 h-3.5 text-white/25 shrink-0 group-hover:text-white/45 transition-colors" />
          <span className="text-[12px] text-white/25 group-hover:text-white/40 transition-colors flex-1 text-left">Search anything...</span>
          <kbd className="ml-auto text-[10px] text-white/20 font-medium border border-white/10 rounded px-1 py-0.5 font-mono">⌘K</kbd>
        </button>
      </div>

      <div id="dashboard-board" className="p-5 space-y-4">
        {/* Stat cards with sparklines */}
        <div className="grid grid-cols-6 gap-3">
          {statCards.map(({ label, value, sub, up, delta, accent, spark }) => (
            <div
              key={label}
              className="rounded-xl bg-[#13161f] border border-white/[0.06] p-3.5 hover:border-white/[0.12] transition-colors"
            >
              <div className="flex items-start justify-between mb-2">
                <p className="text-[10px] text-white/40 font-medium leading-tight">{label}</p>
                {delta && (
                  <div className={`flex items-center gap-0.5 text-[9px] font-semibold ${
                    up === true ? "text-emerald-400" : up === false ? "text-red-400" : "text-white/30"
                  }`}>
                    {up === true  && <TrendingUp   className="w-2.5 h-2.5" />}
                    {up === false && <TrendingDown  className="w-2.5 h-2.5" />}
                    {delta}
                  </div>
                )}
              </div>
              <p className="text-[22px] font-bold leading-none" style={{ color: accent }}>{value}</p>
              <p className="text-[9px] text-white/25 mt-1 mb-2">{sub}</p>
              <Spark data={spark} color={accent} />
            </div>
          ))}
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-3 gap-3">
          {/* Task Velocity */}
          <div className="col-span-2 rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.05]">
              <p className="text-[13px] font-semibold text-white">Task Velocity</p>
              <div className="flex items-center gap-3 text-[10px]">
                {[["#3b82f6", "Created"], ["#10b981", "Completed"]].map(([c, n]) => (
                  <div key={n} className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ background: c as string }} />
                    <span className="text-white/35">{n}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="px-4 pt-3 pb-3">
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: -22 }}>
                  <defs>
                    <linearGradient id="gca" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gda" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="2 4" stroke="rgba(255,255,255,0.04)" vertical={false} />
                  <XAxis dataKey="d" tick={{ fontSize: 9, fill: "rgba(255,255,255,0.25)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.25)" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ fontSize: 11, background: "#1c1f2e", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, boxShadow: "0 8px 24px rgba(0,0,0,0.4)" }}
                    cursor={{ stroke: "rgba(255,255,255,0.06)" }}
                  />
                  <Area type="monotone" dataKey="c"  stroke="#3b82f6" fill="url(#gca)" strokeWidth={2} name="Created"   dot={false} activeDot={{ r: 3 }} />
                  <Area type="monotone" dataKey="d2" stroke="#10b981" fill="url(#gda)" strokeWidth={2} name="Completed" dot={false} activeDot={{ r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Vendor Mix */}
          <div className="rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
            <div className="px-5 py-3 border-b border-white/[0.05]">
              <p className="text-[13px] font-semibold text-white">Vendor Mix</p>
            </div>
            <div className="px-1 py-2">
              {vendorPieData.length > 0 ? (
                <ResponsiveContainer width="100%" height={166}>
                  <PieChart>
                    <Pie data={vendorPieData} cx="50%" cy="45%" innerRadius={44} outerRadius={68} dataKey="value" paddingAngle={4} strokeWidth={0}>
                      {vendorPieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 11, background: "#1c1f2e", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} />
                    <Legend iconSize={7} wrapperStyle={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[166px] flex items-center justify-center text-white/25 text-xs">No data</div>
              )}
            </div>
          </div>
        </div>

        {/* ── Onboarding Pipeline Tracker ── */}
        <div className="rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.05]">
            <div className="flex items-center gap-2.5">
              <p className="text-[13px] font-semibold text-white">Onboarding Pipeline</p>
              {pipelineVendors.length > 0 && (
                <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full"
                  style={{ background: "rgba(99,102,241,0.2)", color: "#818cf8" }}>
                  {pipelineVendors.length} active
                </span>
              )}
            </div>
            <Link href="/vendors">
              <span className="text-[10px] text-blue-400 cursor-pointer hover:text-blue-300 transition-colors">
                View all →
              </span>
            </Link>
          </div>

          {/* Stage legend */}
          <div className="flex items-center gap-6 px-5 py-2 border-b border-white/[0.03] bg-white/[0.015]">
            <div className="flex items-center gap-1.5 text-[9px] text-white/30">
              <div className="w-3 h-3 rounded-full flex items-center justify-center" style={{ background: "#6366f1" }}>
                <CheckCircle2 className="w-2 h-2 text-white" />
              </div>
              Completed step
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-white/30">
              <div className="w-3 h-3 rounded-full" style={{ background: "#f59e0b", boxShadow: "0 0 0 2px rgba(245,158,11,0.25)" }} />
              Current step
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-white/30">
              <div className="w-3 h-3 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }} />
              Pending step
            </div>
            <div className="ml-auto flex items-center gap-1 text-[9px]" style={{ color: "#ef4444" }}>
              <Clock className="w-2.5 h-2.5" /> 7+ days = overdue
            </div>
          </div>

          {pipelineVendors.length === 0 ? (
            <div className="px-5 py-10 text-center text-white/25 text-xs">
              No vendors currently in the onboarding pipeline
            </div>
          ) : (
            <div>
              {pipelineVendors.map((v: any) => (
                <PipelineRow key={v.id} vendor={v} />
              ))}
            </div>
          )}
        </div>

        {/* Tasks table + dept bar */}
        <div className="grid grid-cols-3 gap-3">
          {/* Active Tasks */}
          <div className="col-span-2 rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.05]">
              <p className="text-[13px] font-semibold text-white">Active Tasks</p>
              <a href="/tasks" className="text-[10px] text-blue-400 cursor-pointer hover:text-blue-300 transition-colors">
                View all →
              </a>
            </div>
            {tasks.length === 0 ? (
              <div className="px-5 py-8 text-center text-white/25 text-xs">No tasks yet</div>
            ) : (
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="border-b border-white/[0.04]">
                    {["Task ID", "Vendor", "Department", "Due", "Status", "Priority"].map(h => (
                      <th key={h} className="px-4 py-2 text-left text-[10px] font-medium text-white/25">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tasks.slice(0, 5).map((t: any) => {
                    const statusKey = t.status ?? "open";
                    const s = STATUS_CONFIG[statusKey] ?? STATUS_CONFIG.open;
                    const pColor = PRIORITY_COLOR[t.priority ?? "medium"] ?? "#f59e0b";
                    return (
                      <tr key={t.id} className="border-b border-white/[0.03] hover:bg-white/[0.03] transition-colors">
                        <td className="px-4 py-2.5 font-mono text-white/45 text-[10px]">#{t.id}</td>
                        <td className="px-4 py-2.5 text-white/80 font-medium">{t.vendorName ?? t.vendor?.name ?? "—"}</td>
                        <td className="px-4 py-2.5 text-white/40">{t.departmentName ?? t.department?.name ?? "—"}</td>
                        <td className="px-4 py-2.5 text-white/40">
                          {t.dueDate ? new Date(t.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                            style={{ color: s.color, background: s.bg }}>
                            {s.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: pColor }} />
                            <span className="capitalize text-white/40">{t.priority ?? "medium"}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* By Department */}
          <div className="rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
            <div className="px-5 py-3 border-b border-white/[0.05]">
              <p className="text-[13px] font-semibold text-white">By Department</p>
            </div>
            <div className="px-3 py-3">
              {(deptStats ?? []).length > 0 ? (
                <ResponsiveContainer width="100%" height={178}>
                  <BarChart data={deptStats} barSize={8} margin={{ left: -20 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke="rgba(255,255,255,0.04)" vertical={false} />
                    <XAxis dataKey="departmentName" tick={{ fontSize: 9, fill: "rgba(255,255,255,0.25)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.25)" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 11, background: "#1c1f2e", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                    <Bar dataKey="pending"    fill="#6366f1" name="Pending"     radius={[3,3,0,0]} />
                    <Bar dataKey="inProgress" fill="#f59e0b" name="In Progress" radius={[3,3,0,0]} />
                    <Bar dataKey="completed"  fill="#10b981" name="Completed"   radius={[3,3,0,0]} />
                    <Bar dataKey="overdue"    fill="#ef4444" name="Overdue"     radius={[3,3,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[178px] flex items-center justify-center text-white/25 text-xs">No data</div>
              )}
            </div>
          </div>
        </div>
      </div>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </Layout>
  );
}
