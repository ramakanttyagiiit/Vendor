import {
  LayoutDashboard, Building2, ClipboardList, FileText,
  Users, Bell, Shield, Settings, LogOut, UserCog,
  BarChart3, AlertTriangle, GitBranch, Zap, Activity,
  TrendingUp, TrendingDown, CheckCircle2, Clock
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";

const NAV = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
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
  { label: "Total Vendors", value: "142", sub: "118 active", delta: "+4 this week", up: true, accent: "#3b82f6" },
  { label: "Open Tasks", value: "38", sub: "of 214 total", delta: "-6 since yesterday", up: false, accent: "#06b6d4" },
  { label: "Pending Approvals", value: "12", sub: "awaiting review", delta: "+2 today", up: null, accent: "#f59e0b" },
  { label: "Overdue Tasks", value: "5", sub: "2 SLA breached", delta: "-1 resolved", up: false, accent: "#ef4444" },
  { label: "Completed Today", value: "23", sub: "tasks closed", delta: "+8 vs avg", up: true, accent: "#10b981" },
  { label: "Pending Onboarding", value: "9", sub: "vendors awaiting", delta: "3 near deadline", up: null, accent: "#a855f7" },
  { label: "Total Forms", value: "31", sub: "templates", delta: "2 published today", up: null, accent: "#6366f1" },
  { label: "SLA Compliance", value: "94.2%", sub: "187 on-time", delta: "+1.3% vs last wk", up: true, accent: "#14b8a6" },
];

const trendData = [
  { d: "Apr 4", created: 8, completed: 5, rejected: 1 },
  { d: "Apr 8", created: 12, completed: 9, rejected: 2 },
  { d: "Apr 12", created: 7, completed: 11, rejected: 0 },
  { d: "Apr 16", created: 15, completed: 8, rejected: 3 },
  { d: "Apr 20", created: 10, completed: 13, rejected: 1 },
  { d: "Apr 24", created: 18, completed: 14, rejected: 2 },
  { d: "Apr 28", created: 14, completed: 17, rejected: 0 },
  { d: "May 2", created: 11, completed: 10, rejected: 1 },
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

const ACTIVITY = [
  { action: "Vendor onboarded", entity: "Apex Logistics", user: "Sarah M.", time: "2 min ago", type: "create" },
  { action: "Task overdue", entity: "KYC Review #88", user: "System", time: "18 min ago", type: "alert" },
  { action: "Form approved", entity: "NDA Template v3", user: "David K.", time: "41 min ago", type: "approve" },
  { action: "SLA escalated", entity: "Compliance Check #12", user: "System", time: "1h ago", type: "alert" },
  { action: "Role updated", entity: "admin@vendoraflow.com", user: "Super Admin", time: "2h ago", type: "update" },
  { action: "Task completed", entity: "Bank Detail Verify #44", user: "Priya S.", time: "3h ago", type: "complete" },
];

const typeColor: Record<string, string> = {
  create: "#10b981",
  alert: "#ef4444",
  approve: "#3b82f6",
  update: "#f59e0b",
  complete: "#a855f7",
};

export function ElevatedSurface() {
  return (
    <div className="flex h-screen overflow-hidden bg-[#0f1117] text-white font-['Inter']">
      {/* Sidebar */}
      <aside className="flex flex-col w-56 bg-[#13161f] border-r border-white/[0.06] shrink-0">
        {/* Logo */}
        <div className="flex items-center gap-2.5 px-4 py-4 border-b border-white/[0.06]">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg shrink-0"
            style={{ background: "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)" }}>
            <Building2 className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-semibold text-[13px] tracking-tight text-white">VendoraFlow</span>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-3 px-2 overflow-y-auto space-y-0.5">
          {NAV.map(({ icon: Icon, label, active, badge }) => (
            <div key={label} className="relative">
              {active && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r bg-blue-500" />
              )}
              <div className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer transition-colors ${
                active
                  ? "bg-blue-500/10 text-white"
                  : "text-white/45 hover:text-white/80 hover:bg-white/[0.05]"
              }`}>
                <Icon className={`w-[15px] h-[15px] shrink-0 ${active ? "text-blue-400" : ""}`} />
                <span className="flex-1 truncate">{label}</span>
                {badge ? (
                  <span className="flex items-center justify-center w-4 h-4 rounded-full bg-blue-500 text-white text-[9px] font-bold">
                    {badge}
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </nav>

        {/* User */}
        <div className="border-t border-white/[0.06] p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-500/20 text-blue-400 text-[11px] font-bold shrink-0">
              SA
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-medium text-white/90 truncate">Super Admin</p>
              <p className="text-[10px] text-white/35 truncate">admin@vendoraflow.com</p>
            </div>
            <LogOut className="w-3.5 h-3.5 text-white/30 hover:text-white/60 cursor-pointer shrink-0" />
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] bg-[#0f1117] sticky top-0 z-10">
          <div>
            <h1 className="text-[15px] font-semibold text-white">Dashboard</h1>
            <p className="text-[11px] text-white/40 mt-0.5">Operations overview · May 3, 2026</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.08] text-[11px] text-white/40 cursor-pointer hover:bg-white/[0.08] transition-colors">
              <Clock className="w-3 h-3" />
              Last 30 days
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Stat cards */}
          <div className="grid grid-cols-4 gap-3">
            {STATS.map(({ label, value, sub, delta, up, accent }) => (
              <div key={label}
                className="rounded-xl bg-[#13161f] border border-white/[0.06] p-4 relative overflow-hidden hover:border-white/[0.12] transition-colors group"
                style={{ borderTop: `2px solid ${accent}` }}>
                <p className="text-[11px] text-white/40 font-medium">{label}</p>
                <p className="text-[26px] font-bold text-white mt-1.5 leading-none">{value}</p>
                <p className="text-[10px] text-white/30 mt-1">{sub}</p>
                <div className={`flex items-center gap-1 mt-2 text-[10px] font-medium ${
                  up === true ? "text-emerald-400" : up === false ? "text-red-400" : "text-white/35"
                }`}>
                  {up === true && <TrendingUp className="w-3 h-3" />}
                  {up === false && <TrendingDown className="w-3 h-3" />}
                  {delta}
                </div>
              </div>
            ))}
          </div>

          {/* Charts row 1 */}
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2 rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.05]">
                <div>
                  <p className="text-[13px] font-semibold text-white">Task Activity</p>
                  <p className="text-[10px] text-white/35 mt-0.5">30-day rolling window</p>
                </div>
                <div className="flex items-center gap-3 text-[10px]">
                  {[["#3b82f6","Created"],["#10b981","Completed"],["#ef4444","Rejected"]].map(([c,n]) => (
                    <div key={n} className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full" style={{ background: c as string }} />
                      <span className="text-white/40">{n}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="px-5 py-4">
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={trendData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                    <defs>
                      <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gd" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="d" tick={{ fontSize: 9, fill: "rgba(255,255,255,0.3)" }} />
                    <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.3)" }} />
                    <Tooltip
                      contentStyle={{ fontSize: 11, background: "#1e2130", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }}
                      labelStyle={{ color: "rgba(255,255,255,0.6)" }}
                    />
                    <Area type="monotone" dataKey="created" stroke="#3b82f6" fill="url(#gc)" strokeWidth={1.5} />
                    <Area type="monotone" dataKey="completed" stroke="#10b981" fill="url(#gd)" strokeWidth={1.5} />
                    <Area type="monotone" dataKey="rejected" stroke="#ef4444" fill="none" strokeWidth={1.5} strokeDasharray="4 2" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.05]">
                <p className="text-[13px] font-semibold text-white">Vendor Mix</p>
                <p className="text-[10px] text-white/35 mt-0.5">By category</p>
              </div>
              <div className="px-2 py-3">
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="44%" innerRadius={48} outerRadius={72} dataKey="value" paddingAngle={4}>
                      {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 11, background: "#1e2130", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }} />
                    <Legend iconSize={7} wrapperStyle={{ fontSize: 10, color: "rgba(255,255,255,0.45)" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts row 2 */}
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2 rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.05]">
                <p className="text-[13px] font-semibold text-white">Tasks by Department</p>
                <p className="text-[10px] text-white/35 mt-0.5">Current workload distribution</p>
              </div>
              <div className="px-4 py-4">
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={deptData} barSize={10} margin={{ left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: "rgba(255,255,255,0.3)" }} />
                    <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.3)" }} />
                    <Tooltip contentStyle={{ fontSize: 11, background: "#1e2130", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }} />
                    <Bar dataKey="pending" fill="#3b82f6" name="Pending" radius={[3,3,0,0]} />
                    <Bar dataKey="inProgress" fill="#f59e0b" name="In Progress" radius={[3,3,0,0]} />
                    <Bar dataKey="completed" fill="#10b981" name="Completed" radius={[3,3,0,0]} />
                    <Bar dataKey="overdue" fill="#ef4444" name="Overdue" radius={[3,3,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Activity feed */}
            <div className="rounded-xl bg-[#13161f] border border-white/[0.06] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.05] flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-semibold text-white">Recent Activity</p>
                  <p className="text-[10px] text-white/35 mt-0.5">Live audit trail</p>
                </div>
                <Activity className="w-3.5 h-3.5 text-white/25" />
              </div>
              <div className="px-4 py-3 relative">
                {/* Timeline line */}
                <div className="absolute left-[22px] top-4 bottom-4 w-px bg-white/[0.06]" />
                <div className="space-y-3">
                  {ACTIVITY.map((log, i) => (
                    <div key={i} className="flex items-start gap-3 relative">
                      <div className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center mt-0.5 z-10"
                        style={{ background: typeColor[log.type] + "22", border: `1.5px solid ${typeColor[log.type]}` }}>
                        <div className="w-1.5 h-1.5 rounded-full" style={{ background: typeColor[log.type] }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] text-white/75 font-medium truncate">{log.action}</p>
                        <p className="text-[10px] text-white/35 truncate">{log.entity}</p>
                        <p className="text-[10px] text-white/25 mt-0.5">{log.user} · {log.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
