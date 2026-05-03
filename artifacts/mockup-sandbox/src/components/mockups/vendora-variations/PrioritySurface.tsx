import { useState } from "react";
import {
  LayoutDashboard, Building2, ClipboardList, FileText,
  Users, Bell, Shield, Settings, LogOut, UserCog,
  BarChart3, AlertTriangle, GitBranch, Zap, Search,
  TrendingUp, TrendingDown, Filter, PanelLeftOpen, PanelLeftClose,
  X, Clock, CheckCircle2, Flame
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";

const NAV_GROUPS = [
  {
    label: "Core",
    items: [
      { icon: LayoutDashboard, label: "Dashboard", active: true, color: "#3b82f6" },
      { icon: Building2,       label: "Vendors"   },
      { icon: ClipboardList,   label: "Tasks"     },
      { icon: FileText,        label: "Forms"     },
    ],
  },
  {
    label: "Operations",
    items: [
      { icon: UserCog,       label: "User Mgmt"   },
      { icon: Users,         label: "Departments" },
      { icon: BarChart3,     label: "Reports"     },
      { icon: AlertTriangle, label: "Escalation"  },
      { icon: Zap,           label: "Auto-Assign" },
      { icon: GitBranch,     label: "Workflows"   },
    ],
  },
  {
    label: "System",
    items: [
      { icon: Bell,     label: "Notifications", badge: 3 },
      { icon: Shield,   label: "Audit Logs"               },
      { icon: Settings, label: "Settings"                 },
    ],
  },
];

const ALERTS = [
  { icon: Flame,         label: "5 overdue tasks",      color: "#ef4444", bg: "#ef444415" },
  { icon: AlertTriangle, label: "2 SLA breached",        color: "#f59e0b", bg: "#f59e0b15" },
  { icon: Clock,         label: "12 pending approvals",  color: "#6366f1", bg: "#6366f115" },
  { icon: CheckCircle2,  label: "23 completed today",    color: "#10b981", bg: "#10b98115" },
];

const STATS = [
  { label: "Total Vendors",    value: "142", sub: "118 active",    up: true,  delta: "+4",    accent: "#3b82f6", spark: [80,85,78,92,88,95,90,100] },
  { label: "Open Tasks",       value: "38",  sub: "of 214 total",  up: false, delta: "-6",    accent: "#06b6d4", spark: [50,62,55,70,65,58,45,38]  },
  { label: "Pending Approvals",value: "12",  sub: "awaiting",      up: null,  delta: "+2",    accent: "#f59e0b", spark: [8,10,7,12,9,11,10,12]     },
  { label: "Overdue Tasks",    value: "5",   sub: "2 SLA breach",  up: false, delta: "-1",    accent: "#ef4444", spark: [9,7,8,10,7,6,7,5]         },
  { label: "Done Today",       value: "23",  sub: "tasks closed",  up: true,  delta: "+8",    accent: "#10b981", spark: [10,12,8,15,14,18,20,23]   },
  { label: "SLA Compliance",   value: "94%", sub: "187 on-time",   up: true,  delta: "+1.3%", accent: "#14b8a6", spark: [88,89,91,90,92,93,93,94]  },
];

const trendData = [
  { d: "4/4",  c: 8,  d2: 5  }, { d: "4/8",  c: 12, d2: 9  },
  { d: "4/12", c: 7,  d2: 11 }, { d: "4/16", c: 15, d2: 8  },
  { d: "4/20", c: 10, d2: 13 }, { d: "4/24", c: 18, d2: 14 },
  { d: "4/28", c: 14, d2: 17 }, { d: "5/2",  c: 11, d2: 10 },
];

const deptData = [
  { name: "Legal",   pending: 4, inProgress: 3, completed: 12, overdue: 1 },
  { name: "Finance", pending: 6, inProgress: 5, completed: 18, overdue: 2 },
  { name: "Ops",     pending: 3, inProgress: 8, completed: 21, overdue: 0 },
  { name: "HR",      pending: 5, inProgress: 2, completed: 9,  overdue: 2 },
];

const pieData = [
  { name: "New", value: 38 }, { name: "Existing", value: 62 },
  { name: "Preferred", value: 29 }, { name: "Blacklisted", value: 4 },
];
const PIE_COLORS = ["#3b82f6", "#06b6d4", "#10b981", "#ef4444"];

const TASKS = [
  { id: "#T-2241", vendor: "Apex Logistics", dept: "Legal",   due: "May 4", status: "overdue",     priority: "high"   },
  { id: "#T-2238", vendor: "SkyNet Freight", dept: "Finance", due: "May 5", status: "in_progress", priority: "medium" },
  { id: "#T-2235", vendor: "Meridian Corp",  dept: "Ops",     due: "May 6", status: "pending",     priority: "low"    },
  { id: "#T-2231", vendor: "Vanguard Tech",  dept: "HR",      due: "May 7", status: "in_progress", priority: "medium" },
  { id: "#T-2228", vendor: "BlueStar Ltd",   dept: "Finance", due: "May 8", status: "pending",     priority: "high"   },
];

const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  overdue:     { label: "Overdue",     color: "#ef4444", bg: "#ef444418" },
  in_progress: { label: "In Progress", color: "#f59e0b", bg: "#f59e0b18" },
  pending:     { label: "Pending",     color: "#6366f1", bg: "#6366f118" },
};
const PRIORITY_COLOR: Record<string, string> = { high: "#ef4444", medium: "#f59e0b", low: "#10b981" };

const PERIODS = ["7D", "30D", "90D"];

function Sparkline({ data, color, w = 60, h = 28 }: { data: number[]; color: string; w?: number; h?: number }) {
  const min = Math.min(...data), max = Math.max(...data), range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 3) - 1.5;
    return `${x},${y}`;
  }).join(" ");
  const last = data[data.length - 1];
  const lx = w, ly = h - ((last - min) / range) * (h - 3) - 1.5;
  const id = `ps-${color.replace("#", "")}`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points={`0,${h} ${pts} ${w},${h}`} fill={`url(#${id})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r={2.5} fill={color} />
    </svg>
  );
}

export function PrioritySurface() {
  const [expanded, setExpanded] = useState(false);
  const [period, setPeriod] = useState("30D");
  const [dismissed, setDismissed] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-[#090b11] text-white font-['Inter']">

      {/* Sidebar */}
      <aside
        className="flex flex-col bg-[#0d1018] border-r border-white/[0.06] shrink-0 py-3 transition-all duration-200"
        style={{ width: expanded ? 212 : 56 }}
      >
        {/* Logo + toggle */}
        <div className={`flex items-center mb-3 px-2 ${expanded ? "gap-2.5" : "justify-center"}`}>
          <div className="flex items-center justify-center w-8 h-8 rounded-lg shrink-0"
            style={{ background: "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)" }}>
            <Building2 className="w-4 h-4 text-white" />
          </div>
          {expanded && <span className="font-semibold text-[13px] text-white flex-1 truncate">VendoraFlow</span>}
          <button
            onClick={() => setExpanded(v => !v)}
            className="p-1.5 rounded-lg text-white/25 hover:text-white/60 hover:bg-white/[0.05] transition-colors shrink-0"
          >
            {expanded ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Grouped nav */}
        <div className="flex-1 flex flex-col overflow-y-auto px-2">
          {NAV_GROUPS.map((group, gi) => (
            <div key={group.label} className={gi > 0 ? "mt-1 pt-1 border-t border-white/[0.05]" : ""}>
              {expanded && (
                <p className="text-[9px] font-semibold text-white/18 uppercase tracking-widest px-2 py-1.5">{group.label}</p>
              )}
              <div className="flex flex-col gap-0.5">
                {group.items.map(({ icon: Icon, label, active, badge, color }: any) => (
                  <div key={label} className={`relative flex items-center ${expanded ? "" : "justify-center"}`}>
                    {active && (
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r"
                        style={{ background: color ?? "#3b82f6" }} />
                    )}
                    <div
                      title={!expanded ? label : undefined}
                      className={`relative flex items-center gap-2.5 rounded-lg cursor-pointer transition-all ${
                        expanded ? "w-full px-2.5 py-[5px]" : "w-9 h-9 justify-center"
                      } ${active ? "bg-blue-500/12 text-blue-400" : "text-white/28 hover:text-white/70 hover:bg-white/[0.05]"}`}>
                      <Icon className="w-[14px] h-[14px] shrink-0" />
                      {expanded && <span className="text-[12px] font-medium flex-1 truncate">{label}</span>}
                      {badge && (expanded
                        ? <span className="ml-auto w-4 h-4 rounded-full bg-blue-500 text-[9px] font-bold flex items-center justify-center text-white">{badge}</span>
                        : <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-blue-500 text-[7px] font-bold flex items-center justify-center text-white">{badge}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* User */}
        <div className={`border-t border-white/[0.06] pt-2.5 px-2 flex items-center ${expanded ? "gap-2" : "justify-center"}`}>
          <div className="w-7 h-7 rounded-full bg-blue-500/20 text-blue-400 text-[10px] font-bold flex items-center justify-center shrink-0 cursor-pointer">SA</div>
          {expanded && (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-medium text-white/80 truncate">Super Admin</p>
                <p className="text-[10px] text-white/28 truncate">admin@vendoraflow.com</p>
              </div>
              <LogOut className="w-3.5 h-3.5 text-white/22 hover:text-white/60 cursor-pointer shrink-0" />
            </>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto flex flex-col">

        {/* Header */}
        <div className="flex items-center gap-4 px-6 py-3.5 border-b border-white/[0.06] sticky top-0 z-10 bg-[#090b11]">
          <div className="flex-1">
            <div className="flex items-center gap-1.5 text-[10px] text-white/22">
              <span>VendoraFlow</span>
              <span className="text-white/12">›</span>
              <span className="text-white/50 font-medium">Dashboard</span>
            </div>
            <h1 className="text-[15px] font-semibold text-white mt-0.5 leading-none">Operations Overview</h1>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.07] w-44">
            <Search className="w-3 h-3 text-white/18 shrink-0" />
            <span className="text-[11px] text-white/18">Search…</span>
            <kbd className="ml-auto text-[9px] text-white/14 font-medium">⌘K</kbd>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.07] text-[10.5px] text-white/32 cursor-pointer hover:bg-white/[0.07]">
            <Filter className="w-3 h-3" />
            Filter
          </div>
        </div>

        {/* Priority alert bar */}
        {!dismissed && (
          <div className="flex items-center gap-2 px-5 py-2.5 border-b border-white/[0.05] bg-[#0d1018] shrink-0">
            <span className="text-[10px] text-white/30 font-medium mr-1">Today's attention</span>
            {ALERTS.map(({ icon: Icon, label, color, bg }) => (
              <div key={label} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer hover:opacity-90 transition-opacity"
                style={{ color, background: bg, border: `1px solid ${color}20` }}>
                <Icon className="w-3 h-3 shrink-0" />
                {label}
              </div>
            ))}
            <button
              className="ml-auto p-1 rounded text-white/18 hover:text-white/45 transition-colors"
              onClick={() => setDismissed(true)}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="p-5 space-y-4 flex-1 overflow-y-auto">
          {/* Stats — 3+3 grid with accent gradient fill */}
          <div className="grid grid-cols-3 gap-3">
            {STATS.map(({ label, value, sub, up, delta, accent, spark }) => (
              <div key={label}
                className="rounded-xl border border-white/[0.07] p-4 relative overflow-hidden hover:border-white/[0.13] transition-colors"
                style={{ background: `linear-gradient(135deg, ${accent}08 0%, #13161f 60%)` }}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-[10px] font-medium text-white/38 uppercase tracking-wide">{label}</p>
                    <p className="text-[28px] font-bold leading-tight mt-1" style={{ color: accent }}>{value}</p>
                    <p className="text-[10px] text-white/28 mt-0.5">{sub}</p>
                  </div>
                  <div className={`flex items-center gap-0.5 text-[10px] font-semibold mt-0.5 ${
                    up === true ? "text-emerald-400" : up === false ? "text-rose-400" : "text-white/28"
                  }`}>
                    {up === true && <TrendingUp className="w-3 h-3" />}
                    {up === false && <TrendingDown className="w-3 h-3" />}
                    {delta}
                  </div>
                </div>
                <Sparkline data={spark} color={accent} w={96} h={30} />
              </div>
            ))}
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 rounded-xl bg-[#0d1018] border border-white/[0.07] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.05]">
                <div>
                  <p className="text-[12.5px] font-semibold text-white">Task Velocity</p>
                  <p className="text-[10px] text-white/28 mt-0.5">Created vs completed over time</p>
                </div>
                <div className="flex items-center bg-white/[0.04] border border-white/[0.07] rounded-lg overflow-hidden">
                  {PERIODS.map(p => (
                    <button
                      key={p}
                      onClick={() => setPeriod(p)}
                      className={`px-2.5 py-1 text-[10px] font-medium transition-colors ${
                        period === p
                          ? "bg-blue-500/20 text-blue-400"
                          : "text-white/28 hover:text-white/55"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="px-4 py-3">
                <ResponsiveContainer width="100%" height={155}>
                  <AreaChart data={trendData} margin={{ top: 4, right: 4, bottom: 0, left: -22 }}>
                    <defs>
                      <linearGradient id="ps1" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.22}/>
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="ps2" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.22}/>
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="1 4" stroke="rgba(255,255,255,0.04)" vertical={false} />
                    <XAxis dataKey="d" tick={{ fontSize: 9, fill: "rgba(255,255,255,0.28)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.28)" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 11, background: "#161926", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} cursor={{ stroke: "rgba(255,255,255,0.06)" }} />
                    <Area type="monotone" dataKey="c"  stroke="#3b82f6" fill="url(#ps1)" strokeWidth={2} name="Created"   dot={false} activeDot={{ r: 3 }} />
                    <Area type="monotone" dataKey="d2" stroke="#10b981" fill="url(#ps2)" strokeWidth={2} name="Completed" dot={false} activeDot={{ r: 3 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#0d1018] border border-white/[0.07] overflow-hidden">
              <div className="px-5 py-3 border-b border-white/[0.05]">
                <p className="text-[12.5px] font-semibold text-white">Vendor Mix</p>
                <p className="text-[10px] text-white/28 mt-0.5">142 vendors total</p>
              </div>
              <div className="px-1 py-2">
                <ResponsiveContainer width="100%" height={162}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="43%" innerRadius={44} outerRadius={68} dataKey="value" paddingAngle={3} strokeWidth={0}>
                      {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 11, background: "#161926", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} />
                    <Legend iconSize={6} iconType="circle" wrapperStyle={{ fontSize: 10, color: "rgba(255,255,255,0.38)" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Task table + dept chart */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 rounded-xl bg-[#0d1018] border border-white/[0.07] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.05]">
                <div className="flex items-center gap-2">
                  <p className="text-[12.5px] font-semibold text-white">Active Tasks</p>
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[9px] font-bold border border-rose-500/20">
                    2 critical
                  </span>
                </div>
                <span className="text-[10px] text-blue-400/75 cursor-pointer hover:text-blue-300">View all →</span>
              </div>
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/[0.04]">
                    {["Task", "Vendor", "Dept", "Due", "Status", "Pri."].map(h => (
                      <th key={h} className="px-4 py-2 text-left text-[9.5px] font-semibold text-white/18 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TASKS.map((t) => {
                    const s = STATUS[t.status];
                    const pColor = PRIORITY_COLOR[t.priority];
                    const isOverdue = t.status === "overdue";
                    return (
                      <tr key={t.id}
                        className={`border-b border-white/[0.03] transition-colors ${isOverdue ? "bg-rose-500/[0.04] hover:bg-rose-500/[0.07]" : "hover:bg-white/[0.025]"}`}>
                        <td className="pl-3 pr-4 py-2.5">
                          <div className="flex items-center gap-2">
                            {isOverdue && <div className="w-1 h-5 rounded-full bg-rose-500/60 shrink-0" />}
                            <span className="font-mono text-[10px] text-white/38 bg-white/[0.04] px-1.5 py-0.5 rounded">{t.id}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-[11px] text-white/72 font-medium">{t.vendor}</td>
                        <td className="px-4 py-2.5 text-[11px] text-white/32">{t.dept}</td>
                        <td className="px-4 py-2.5 text-[11px] text-white/32">{t.due}</td>
                        <td className="px-4 py-2.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                            style={{ color: s.color, background: s.bg }}>{s.label}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: pColor }} />
                            <span className="capitalize text-[10px] text-white/32">{t.priority}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-[#0d1018] border border-white/[0.07] overflow-hidden">
              <div className="px-5 py-3 border-b border-white/[0.05]">
                <p className="text-[12.5px] font-semibold text-white">By Department</p>
                <div className="flex flex-wrap gap-2 mt-1.5">
                  {[["#6366f1","Pending"],["#f59e0b","Active"],["#10b981","Done"],["#ef4444","OD"]].map(([c,n]) => (
                    <div key={n as string} className="flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-sm" style={{ background: c as string }} />
                      <span className="text-[9px] text-white/28">{n}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="px-3 py-3">
                <ResponsiveContainer width="100%" height={172}>
                  <BarChart data={deptData} barSize={7} barGap={2} margin={{ left: -22 }}>
                    <CartesianGrid strokeDasharray="1 4" stroke="rgba(255,255,255,0.04)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: "rgba(255,255,255,0.28)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.28)" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 11, background: "#161926", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} cursor={{ fill: "rgba(255,255,255,0.025)" }} />
                    <Bar dataKey="pending"    fill="#6366f1" name="Pending"     radius={[3,3,0,0]} />
                    <Bar dataKey="inProgress" fill="#f59e0b" name="In Progress" radius={[3,3,0,0]} />
                    <Bar dataKey="completed"  fill="#10b981" name="Completed"   radius={[3,3,0,0]} />
                    <Bar dataKey="overdue"    fill="#ef4444" name="Overdue"     radius={[3,3,0,0]} />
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
