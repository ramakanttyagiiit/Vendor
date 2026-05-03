import { useState } from "react";
import {
  LayoutDashboard, Building2, ClipboardList, FileText,
  Users, Bell, Shield, Settings, LogOut, UserCog,
  BarChart3, AlertTriangle, GitBranch, Zap, Search,
  TrendingUp, TrendingDown, Filter, PanelLeftOpen, PanelLeftClose,
  CheckCircle, Circle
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
      { icon: Building2, label: "Vendors" },
      { icon: ClipboardList, label: "Tasks" },
      { icon: FileText, label: "Forms" },
    ],
  },
  {
    label: "Operations",
    items: [
      { icon: UserCog, label: "User Mgmt" },
      { icon: Users, label: "Departments" },
      { icon: BarChart3, label: "Reports" },
      { icon: AlertTriangle, label: "Escalation" },
      { icon: Zap, label: "Auto-Assign" },
      { icon: GitBranch, label: "Workflows" },
    ],
  },
  {
    label: "System",
    items: [
      { icon: Bell, label: "Notifications", badge: 3 },
      { icon: Shield, label: "Audit Logs" },
      { icon: Settings, label: "Settings" },
    ],
  },
];

const STATS = [
  { label: "Vendors",    value: "142", sub: "118 active",    up: true,  delta: "+4",     accent: "#3b82f6", spark: [80,85,78,92,88,95,90,100] },
  { label: "Open Tasks", value: "38",  sub: "214 total",     up: false, delta: "-6",     accent: "#06b6d4", spark: [50,62,55,70,65,58,45,38]  },
  { label: "Approvals",  value: "12",  sub: "pending",       up: null,  delta: "+2",     accent: "#f59e0b", spark: [8,10,7,12,9,11,10,12]     },
  { label: "Overdue",    value: "5",   sub: "2 SLA breach",  up: false, delta: "-1",     accent: "#ef4444", spark: [9,7,8,10,7,6,7,5]         },
  { label: "Done Today", value: "23",  sub: "tasks closed",  up: true,  delta: "+8",     accent: "#10b981", spark: [10,12,8,15,14,18,20,23]   },
  { label: "SLA Rate",   value: "94%", sub: "187 on-time",   up: true,  delta: "+1.3%",  accent: "#14b8a6", spark: [88,89,91,90,92,93,93,94]  },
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
  { id: "#T-2241", vendor: "Apex Logistics",  dept: "Legal",   due: "May 4", status: "overdue",     priority: "high"   },
  { id: "#T-2238", vendor: "SkyNet Freight",  dept: "Finance", due: "May 5", status: "in_progress", priority: "medium" },
  { id: "#T-2235", vendor: "Meridian Corp",   dept: "Ops",     due: "May 6", status: "pending",     priority: "low"    },
  { id: "#T-2231", vendor: "Vanguard Tech",   dept: "HR",      due: "May 7", status: "in_progress", priority: "medium" },
  { id: "#T-2228", vendor: "BlueStar Ltd",    dept: "Finance", due: "May 8", status: "pending",     priority: "high"   },
];

const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  overdue:     { label: "Overdue",     color: "#ef4444", bg: "#ef444418" },
  in_progress: { label: "In Progress", color: "#f59e0b", bg: "#f59e0b18" },
  pending:     { label: "Pending",     color: "#6366f1", bg: "#6366f118" },
};

const PRIORITY_COLOR: Record<string, string> = {
  high: "#ef4444", medium: "#f59e0b", low: "#10b981",
};

// Sparkline with integrated number display
function SparkCard({ label, value, sub, up, delta, accent, spark }: typeof STATS[0]) {
  const min = Math.min(...spark), max = Math.max(...spark), range = max - min || 1;
  const W = 72, H = 32;
  const pts = spark.map((v, i) => {
    const x = (i / (spark.length - 1)) * W;
    const y = H - ((v - min) / range) * (H - 4) - 2;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="rounded-xl bg-[#13161f] border border-white/[0.07] p-3.5 flex flex-col gap-2 hover:border-white/[0.14] transition-colors group">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-medium text-white/40 uppercase tracking-wide">{label}</span>
        <span className={`text-[9px] font-semibold flex items-center gap-0.5 ${
          up === true ? "text-emerald-400" : up === false ? "text-rose-400" : "text-white/30"
        }`}>
          {up === true && <TrendingUp className="w-2.5 h-2.5" />}
          {up === false && <TrendingDown className="w-2.5 h-2.5" />}
          {delta}
        </span>
      </div>

      {/* Number + sparkline side by side */}
      <div className="flex items-end justify-between gap-2">
        <div>
          <span className="text-[26px] font-bold leading-none" style={{ color: accent }}>{value}</span>
          <p className="text-[9px] text-white/25 mt-1">{sub}</p>
        </div>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="shrink-0 mb-1">
          <defs>
            <linearGradient id={`g${accent.replace("#","")}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accent} stopOpacity={0.3}/>
              <stop offset="100%" stopColor={accent} stopOpacity={0}/>
            </linearGradient>
          </defs>
          <polygon
            points={`0,${H} ${pts} ${W},${H}`}
            fill={`url(#g${accent.replace("#","")})`}
          />
          <polyline points={pts} fill="none" stroke={accent} strokeWidth={1.5}
            strokeLinecap="round" strokeLinejoin="round" />
          {/* Terminal dot */}
          {(() => {
            const lastV = spark[spark.length - 1];
            const lx = W;
            const ly = H - ((lastV - min) / range) * (H - 4) - 2;
            return <circle cx={lx} cy={ly} r={2.5} fill={accent} />;
          })()}
        </svg>
      </div>
    </div>
  );
}

export function Calibrated() {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-[#090c13] text-white font-['Inter']">

      {/* Sidebar */}
      <aside
        className="flex flex-col bg-[#0f1219] border-r border-white/[0.06] shrink-0 py-3 transition-all duration-200"
        style={{ width: expanded ? 212 : 56 }}
      >
        {/* Logo row */}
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

        {/* Nav groups */}
        <div className="flex-1 flex flex-col overflow-y-auto px-2">
          {NAV_GROUPS.map((group, gi) => (
            <div key={group.label} className={gi > 0 ? "mt-1 pt-1 border-t border-white/[0.05]" : ""}>
              {expanded && (
                <p className="text-[9px] font-semibold text-white/20 uppercase tracking-widest px-2 py-1.5">
                  {group.label}
                </p>
              )}
              {!expanded && gi > 0 && <div className="h-1" />}
              <div className="flex flex-col gap-0.5">
                {group.items.map(({ icon: Icon, label, active, badge, color }: any) => (
                  <div key={label} className={`relative flex items-center ${expanded ? "" : "justify-center"}`}>
                    {active && (
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-0.5 rounded-r"
                        style={{ background: color ?? "#3b82f6" }} />
                    )}
                    <div
                      title={!expanded ? label : undefined}
                      className={`relative flex items-center gap-2.5 rounded-lg cursor-pointer transition-all ${
                        expanded ? "w-full px-2.5 py-[5px]" : "w-9 h-9 justify-center"
                      } ${
                        active ? "bg-blue-500/12 text-blue-400" : "text-white/30 hover:text-white/70 hover:bg-white/[0.05]"
                      }`}>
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
                <p className="text-[10px] text-white/30 truncate">admin@vendoraflow.com</p>
              </div>
              <LogOut className="w-3.5 h-3.5 text-white/25 hover:text-white/60 cursor-pointer shrink-0" />
            </>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {/* Header */}
        <div className="flex items-center gap-4 px-6 py-3.5 border-b border-white/[0.06] sticky top-0 z-10 bg-[#090c13]">
          <div className="flex-1">
            <div className="flex items-center gap-1.5 text-[10.5px] text-white/25">
              <span>VendoraFlow</span>
              <span className="text-white/15">›</span>
              <span className="text-white/55 font-medium">Dashboard</span>
            </div>
            <h1 className="text-[15px] font-semibold text-white mt-0.5 leading-none">Operations Overview</h1>
          </div>
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/8 border border-emerald-500/20 text-[10px] text-emerald-400">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            All systems operational
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.07] w-48">
            <Search className="w-3 h-3 text-white/20 shrink-0" />
            <span className="text-[11px] text-white/20">Search…</span>
            <span className="ml-auto text-[9px] text-white/15 font-medium">⌘K</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.07] text-[10.5px] text-white/35 cursor-pointer hover:bg-white/[0.07]">
            <Filter className="w-3 h-3" />
            Filter
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Stats — number + sparkline integrated */}
          <div className="grid grid-cols-6 gap-3">
            {STATS.map((s) => <SparkCard key={s.label} {...s} />)}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 rounded-xl bg-[#13161f] border border-white/[0.07] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.05]">
                <div>
                  <p className="text-[12.5px] font-semibold text-white">Task Velocity</p>
                  <p className="text-[10px] text-white/30 mt-0.5">30-day rolling window</p>
                </div>
                <div className="flex items-center gap-3">
                  {[["#3b82f6","Created"],["#10b981","Completed"]].map(([c,n]) => (
                    <div key={n as string} className="flex items-center gap-1.5">
                      <div className="w-6 h-0.5 rounded-full" style={{ background: c as string }} />
                      <span className="text-[10px] text-white/35">{n}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="px-4 py-3">
                <ResponsiveContainer width="100%" height={165}>
                  <AreaChart data={trendData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                    <defs>
                      <linearGradient id="gcal1" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.2}/>
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="gcal2" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.2}/>
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="1 4" stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="d" tick={{ fontSize: 9, fill: "rgba(255,255,255,0.3)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.3)" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 11, background: "#1a1d2b", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, boxShadow: "0 8px 24px rgba(0,0,0,0.4)" }} cursor={{ stroke: "rgba(255,255,255,0.08)" }} />
                    <Area type="monotone" dataKey="c" stroke="#3b82f6" fill="url(#gcal1)" strokeWidth={2} name="Created" dot={false} activeDot={{ r: 3, fill: "#3b82f6" }} />
                    <Area type="monotone" dataKey="d2" stroke="#10b981" fill="url(#gcal2)" strokeWidth={2} name="Completed" dot={false} activeDot={{ r: 3, fill: "#10b981" }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#13161f] border border-white/[0.07] overflow-hidden">
              <div className="px-5 py-3 border-b border-white/[0.05]">
                <p className="text-[12.5px] font-semibold text-white">Vendor Mix</p>
                <p className="text-[10px] text-white/30 mt-0.5">142 vendors total</p>
              </div>
              <div className="px-1 py-2">
                <ResponsiveContainer width="100%" height={172}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="43%" innerRadius={46} outerRadius={70} dataKey="value" paddingAngle={3} strokeWidth={0}>
                      {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 11, background: "#1a1d2b", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} />
                    <Legend iconSize={6} iconType="circle" wrapperStyle={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Task table + dept chart */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 rounded-xl bg-[#13161f] border border-white/[0.07] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.05]">
                <p className="text-[12.5px] font-semibold text-white">Active Tasks</p>
                <span className="text-[10px] text-blue-400/80 cursor-pointer hover:text-blue-300">View all →</span>
              </div>
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/[0.04]">
                    {["Task", "Vendor", "Dept", "Due", "Status", "Pri."].map(h => (
                      <th key={h} className="px-4 py-2 text-left text-[9.5px] font-semibold text-white/20 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TASKS.map((t) => {
                    const s = STATUS[t.status];
                    const pColor = PRIORITY_COLOR[t.priority];
                    return (
                      <tr key={t.id}
                        className="border-b border-white/[0.03] hover:bg-white/[0.025] transition-colors"
                        style={{ borderLeft: `2px solid ${pColor}22` }}>
                        <td className="pl-3 pr-4 py-2.5">
                          <span className="font-mono text-[10px] text-white/40 bg-white/[0.04] px-1.5 py-0.5 rounded">{t.id}</span>
                        </td>
                        <td className="px-4 py-2.5 text-[11px] text-white/75 font-medium">{t.vendor}</td>
                        <td className="px-4 py-2.5 text-[11px] text-white/35">{t.dept}</td>
                        <td className="px-4 py-2.5 text-[11px] text-white/35">{t.due}</td>
                        <td className="px-4 py-2.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                            style={{ color: s.color, background: s.bg }}>{s.label}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: pColor }} />
                            <span className="capitalize text-[10px] text-white/35">{t.priority}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-[#13161f] border border-white/[0.07] overflow-hidden">
              <div className="px-5 py-3 border-b border-white/[0.05]">
                <p className="text-[12.5px] font-semibold text-white">By Department</p>
                <div className="flex items-center gap-3 mt-1.5">
                  {[["#6366f1","Pending"],["#f59e0b","Active"],["#10b981","Done"],["#ef4444","OD"]].map(([c,n]) => (
                    <div key={n as string} className="flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-sm" style={{ background: c as string }} />
                      <span className="text-[9px] text-white/30">{n}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="px-3 py-3">
                <ResponsiveContainer width="100%" height={178}>
                  <BarChart data={deptData} barSize={7} barGap={2} margin={{ left: -20 }}>
                    <CartesianGrid strokeDasharray="1 4" stroke="rgba(255,255,255,0.04)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: "rgba(255,255,255,0.3)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.3)" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 11, background: "#1a1d2b", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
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
