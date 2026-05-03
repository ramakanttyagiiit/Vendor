import { useState } from "react";
import {
  LayoutDashboard, Building2, ClipboardList, FileText,
  Users, Bell, Shield, Settings, LogOut, UserCog,
  BarChart3, AlertTriangle, GitBranch, Zap, Search,
  TrendingUp, TrendingDown, CheckCircle2, Clock, Activity,
  ChevronRight, Filter, PanelLeftOpen, PanelLeftClose
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";

const NAV = [
  { icon: LayoutDashboard, label: "Dashboard", active: true, color: "#3b82f6" },
  { icon: Building2, label: "Vendors" },
  { icon: ClipboardList, label: "Tasks" },
  { icon: FileText, label: "Forms" },
  { icon: UserCog, label: "User Mgmt" },
  { icon: Users, label: "Departments" },
  { icon: BarChart3, label: "Reports" },
  { icon: AlertTriangle, label: "Escalation" },
  { icon: Zap, label: "Auto-Assign" },
  { icon: GitBranch, label: "Workflows" },
  { icon: Bell, label: "Notifications", badge: 3 },
  { icon: Shield, label: "Audit Logs" },
  { icon: Settings, label: "Settings" },
];

const STATS = [
  {
    label: "Vendors", value: "142", sub: "118 active", up: true, delta: "+4",
    accent: "#3b82f6", spark: [80,85,78,92,88,95,90,100],
  },
  {
    label: "Open Tasks", value: "38", sub: "214 total", up: false, delta: "-6",
    accent: "#06b6d4", spark: [50,62,55,70,65,58,45,38],
  },
  {
    label: "Approvals", value: "12", sub: "pending", up: null, delta: "+2",
    accent: "#f59e0b", spark: [8,10,7,12,9,11,10,12],
  },
  {
    label: "Overdue", value: "5", sub: "2 SLA breach", up: false, delta: "-1",
    accent: "#ef4444", spark: [9,7,8,10,7,6,7,5],
  },
  {
    label: "Done Today", value: "23", sub: "tasks", up: true, delta: "+8",
    accent: "#10b981", spark: [10,12,8,15,14,18,20,23],
  },
  {
    label: "SLA Rate", value: "94.2%", sub: "187 on-time", up: true, delta: "+1.3%",
    accent: "#14b8a6", spark: [88,89,91,90,92,93,93,94],
  },
];

const trendData = [
  { d: "4/4", c: 8, d2: 5 }, { d: "4/8", c: 12, d2: 9 },
  { d: "4/12", c: 7, d2: 11 }, { d: "4/16", c: 15, d2: 8 },
  { d: "4/20", c: 10, d2: 13 }, { d: "4/24", c: 18, d2: 14 },
  { d: "4/28", c: 14, d2: 17 }, { d: "5/2", c: 11, d2: 10 },
];

const deptData = [
  { name: "Legal", pending: 4, inProgress: 3, completed: 12, overdue: 1 },
  { name: "Finance", pending: 6, inProgress: 5, completed: 18, overdue: 2 },
  { name: "Ops", pending: 3, inProgress: 8, completed: 21, overdue: 0 },
  { name: "HR", pending: 5, inProgress: 2, completed: 9, overdue: 2 },
];

const pieData = [
  { name: "New", value: 38 },
  { name: "Existing", value: 62 },
  { name: "Preferred", value: 29 },
  { name: "Blacklisted", value: 4 },
];
const PIE_COLORS = ["#3b82f6", "#06b6d4", "#10b981", "#ef4444"];

const TASKS = [
  { id: "#T-2241", vendor: "Apex Logistics", dept: "Legal", due: "May 4", status: "overdue", priority: "high" },
  { id: "#T-2238", vendor: "SkyNet Freight", dept: "Finance", due: "May 5", status: "in_progress", priority: "medium" },
  { id: "#T-2235", vendor: "Meridian Corp", dept: "Ops", due: "May 6", status: "pending", priority: "low" },
  { id: "#T-2231", vendor: "Vanguard Tech", dept: "HR", due: "May 7", status: "in_progress", priority: "medium" },
  { id: "#T-2228", vendor: "BlueStar Ltd", dept: "Finance", due: "May 8", status: "pending", priority: "high" },
];

const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
  overdue: { label: "Overdue", color: "#ef4444", bg: "#ef444420" },
  in_progress: { label: "In Progress", color: "#f59e0b", bg: "#f59e0b20" },
  pending: { label: "Pending", color: "#6366f1", bg: "#6366f120" },
};

const priorityConfig: Record<string, string> = {
  high: "#ef4444",
  medium: "#f59e0b",
  low: "#10b981",
};

// Tiny sparkline component
function Spark({ data, color }: { data: number[]; color: string }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 60;
  const h = 28;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x},${y}`;
  }).join(" ");
  const fill = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x},${y}`;
  }).join(" ");

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`sg-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.25} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon
        points={`0,${h} ${fill} ${w},${h}`}
        fill={`url(#sg-${color})`}
      />
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CompactCommand() {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-[#0a0c12] text-white font-['Inter']">
      {/* Sidebar */}
      <aside
        className="flex flex-col bg-[#0f1117] border-r border-white/[0.06] shrink-0 py-3 gap-1 transition-all duration-200"
        style={{ width: expanded ? 208 : 56 }}
      >
        {/* Logo + toggle */}
        <div className={`flex items-center mb-2 px-2 ${expanded ? "gap-2.5" : "justify-center"}`}>
          <div className="flex items-center justify-center w-8 h-8 rounded-lg shrink-0"
            style={{ background: "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)" }}>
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

        <div className="flex-1 flex flex-col gap-0.5 w-full px-2 overflow-y-auto">
          {NAV.map(({ icon: Icon, label, active, badge, color }) => (
            <div key={label} className={`relative flex items-center ${expanded ? "" : "justify-center"}`}>
              {active && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-0.5 rounded-r"
                  style={{ background: color ?? "#3b82f6" }} />
              )}
              <div
                title={!expanded ? label : undefined}
                className={`relative flex items-center gap-2.5 rounded-lg cursor-pointer transition-all ${
                  expanded ? "w-full px-2.5 py-1.5" : "w-9 h-9 justify-center"
                } ${
                  active
                    ? "bg-blue-500/15 text-blue-400"
                    : "text-white/30 hover:text-white/70 hover:bg-white/[0.05]"
                }`}>
                <Icon className="w-[15px] h-[15px] shrink-0" />
                {expanded && (
                  <span className="text-[12.5px] font-medium truncate flex-1">{label}</span>
                )}
                {badge ? (
                  expanded ? (
                    <span className="ml-auto flex items-center justify-center w-4 h-4 rounded-full bg-blue-500 text-white text-[9px] font-bold">
                      {badge}
                    </span>
                  ) : (
                    <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-blue-500 text-white text-[8px] font-bold flex items-center justify-center">
                      {badge}
                    </span>
                  )
                ) : null}
              </div>
            </div>
          ))}
        </div>

        {/* User */}
        <div className={`border-t border-white/[0.06] pt-2 px-2 flex items-center ${expanded ? "gap-2.5" : "justify-center"}`}>
          <div className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-500/20 text-blue-400 text-[10px] font-bold shrink-0 cursor-pointer">
            SA
          </div>
          {expanded && (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-medium text-white/80 truncate">Super Admin</p>
                <p className="text-[10px] text-white/30 truncate">admin@vendoraflow.com</p>
              </div>
              <LogOut className="w-3.5 h-3.5 text-white/25 hover:text-white/60 cursor-pointer shrink-0" />
            </>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {/* Top bar */}
        <div className="flex items-center gap-4 px-6 py-3.5 border-b border-white/[0.06] sticky top-0 z-10 bg-[#0a0c12]">
          <div className="flex-1">
            <div className="flex items-center gap-1.5 text-[11px] text-white/30">
              <span>VendoraFlow</span>
              <ChevronRight className="w-3 h-3" />
              <span className="text-white/60 font-medium">Dashboard</span>
            </div>
            <h1 className="text-[16px] font-semibold text-white mt-0.5">Operations Overview</h1>
          </div>
          {/* Search */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.05] border border-white/[0.08] w-52">
            <Search className="w-3.5 h-3.5 text-white/25 shrink-0" />
            <span className="text-[12px] text-white/25">Search anything...</span>
            <span className="ml-auto text-[10px] text-white/20 font-medium">⌘K</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] border border-white/[0.08] text-[11px] text-white/40 cursor-pointer hover:bg-white/[0.08]">
            <Filter className="w-3 h-3" />
            Filter
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Stat cards with sparklines */}
          <div className="grid grid-cols-6 gap-3">
            {STATS.map(({ label, value, sub, up, delta, accent, spark }) => (
              <div key={label}
                className="rounded-xl bg-[#13161f] border border-white/[0.06] p-3.5 hover:border-white/[0.12] transition-colors">
                <div className="flex items-start justify-between mb-2">
                  <p className="text-[10px] text-white/40 font-medium leading-tight">{label}</p>
                  <div className={`flex items-center gap-0.5 text-[9px] font-semibold ${
                    up === true ? "text-emerald-400" : up === false ? "text-red-400" : "text-white/30"
                  }`}>
                    {up === true && <TrendingUp className="w-2.5 h-2.5" />}
                    {up === false && <TrendingDown className="w-2.5 h-2.5" />}
                    {delta}
                  </div>
                </div>
                <p className="text-[22px] font-bold leading-none" style={{ color: accent }}>{value}</p>
                <p className="text-[9px] text-white/25 mt-1 mb-2">{sub}</p>
                <Spark data={spark} color={accent} />
              </div>
            ))}
          </div>

          {/* Row 2: charts */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.05]">
                <p className="text-[13px] font-semibold text-white">Task Velocity</p>
                <div className="flex items-center gap-3 text-[10px]">
                  {[["#3b82f6","Created"],["#10b981","Completed"]].map(([c,n]) => (
                    <div key={n} className="flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full" style={{ background: c as string }} />
                      <span className="text-white/35">{n}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="px-4 pt-3 pb-3">
                <ResponsiveContainer width="100%" height={160}>
                  <AreaChart data={trendData} margin={{ top: 4, right: 4, bottom: 0, left: -22 }}>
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
                    <CartesianGrid strokeDasharray="2 4" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="d" tick={{ fontSize: 9, fill: "rgba(255,255,255,0.25)" }} />
                    <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.25)" }} />
                    <Tooltip contentStyle={{ fontSize: 11, background: "#1c1f2e", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} />
                    <Area type="monotone" dataKey="c" stroke="#3b82f6" fill="url(#gca)" strokeWidth={2} name="Created" dot={false} />
                    <Area type="monotone" dataKey="d2" stroke="#10b981" fill="url(#gda)" strokeWidth={2} name="Completed" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
              <div className="px-5 py-3 border-b border-white/[0.05]">
                <p className="text-[13px] font-semibold text-white">Vendor Mix</p>
              </div>
              <div className="px-1 py-2">
                <ResponsiveContainer width="100%" height={166}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="45%" innerRadius={44} outerRadius={68} dataKey="value" paddingAngle={4}>
                      {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 11, background: "#1c1f2e", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} />
                    <Legend iconSize={7} wrapperStyle={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Row 3: task table + dept bar */}
          <div className="grid grid-cols-3 gap-3">
            {/* Task table */}
            <div className="col-span-2 rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.05]">
                <p className="text-[13px] font-semibold text-white">Active Tasks</p>
                <span className="text-[10px] text-blue-400 cursor-pointer hover:text-blue-300">View all →</span>
              </div>
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="border-b border-white/[0.04]">
                    {["Task ID", "Vendor", "Department", "Due", "Status", "Priority"].map(h => (
                      <th key={h} className="px-4 py-2 text-left text-[10px] font-medium text-white/25">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TASKS.map((t) => {
                    const s = statusConfig[t.status];
                    return (
                      <tr key={t.id} className="border-b border-white/[0.03] hover:bg-white/[0.03] transition-colors">
                        <td className="px-4 py-2.5 font-mono text-white/50">{t.id}</td>
                        <td className="px-4 py-2.5 text-white/80 font-medium">{t.vendor}</td>
                        <td className="px-4 py-2.5 text-white/40">{t.dept}</td>
                        <td className="px-4 py-2.5 text-white/40">{t.due}</td>
                        <td className="px-4 py-2.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                            style={{ color: s.color, background: s.bg }}>
                            {s.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <div className="w-1.5 h-1.5 rounded-full" style={{ background: priorityConfig[t.priority] }} />
                            <span className="capitalize text-white/40">{t.priority}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Dept bar */}
            <div className="rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
              <div className="px-5 py-3 border-b border-white/[0.05]">
                <p className="text-[13px] font-semibold text-white">By Department</p>
              </div>
              <div className="px-3 py-3">
                <ResponsiveContainer width="100%" height={178}>
                  <BarChart data={deptData} barSize={8} margin={{ left: -20 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: "rgba(255,255,255,0.25)" }} />
                    <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.25)" }} />
                    <Tooltip contentStyle={{ fontSize: 11, background: "#1c1f2e", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} />
                    <Bar dataKey="pending" fill="#6366f1" name="Pending" radius={[3,3,0,0]} />
                    <Bar dataKey="inProgress" fill="#f59e0b" name="In Progress" radius={[3,3,0,0]} />
                    <Bar dataKey="completed" fill="#10b981" name="Completed" radius={[3,3,0,0]} />
                    <Bar dataKey="overdue" fill="#ef4444" name="Overdue" radius={[3,3,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
