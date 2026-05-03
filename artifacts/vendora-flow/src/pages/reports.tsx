import { useState, useEffect } from "react";
import { Layout, PageHeader } from "@/components/layout";
import {
  useGetSettings, useListVendors, useListTasks, useListAuditLogs
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  Download, BarChart3, Building2, ClipboardList, Shield,
  AlertTriangle, Clock, ExternalLink, FileSpreadsheet,
  CalendarClock, Plus, Pencil, Trash2, Play, CheckCircle2,
  Mail, RefreshCw, PauseCircle, PlayCircle, MailWarning,
  Timer, Loader2, FileDown,
} from "lucide-react";
import { exportPageAsPDF } from "@/lib/export-pdf";
import { cn } from "@/lib/utils";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

function relativeTime(dt: string | null | undefined): string {
  if (!dt) return "—";
  const diff = new Date(dt).getTime() - Date.now();
  const abs = Math.abs(diff);
  const mins = Math.floor(abs / 60000);
  const hours = Math.floor(abs / 3600000);
  const days = Math.floor(abs / 86400000);
  const past = diff < 0;
  if (days > 0) return past ? `${days}d ago` : `in ${days}d`;
  if (hours > 0) return past ? `${hours}h ago` : `in ${hours}h`;
  if (mins > 0) return past ? `${mins}m ago` : `in ${mins}m`;
  return past ? "just now" : "soon";
}

const BASE_URL = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

function buildExportUrl(path: string, params: Record<string, string>) {
  const qs = Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
  return `${BASE_URL}${path}${qs ? "?" + qs : ""}`;
}

type ExportCol = { key: string; label: string; format?: (v: any) => string };

function exportTableCSV(rows: any[], cols: ExportCol[], filename: string) {
  const header = cols.map(c => `"${c.label}"`).join(",");
  const body = rows.map(row =>
    cols.map(c => {
      const raw = row[c.key] ?? "";
      const val = c.format ? c.format(raw) : String(raw);
      return `"${val.replace(/"/g, '""')}"`;
    }).join(",")
  ).join("\n");
  const blob = new Blob(["\uFEFF" + header + "\n" + body], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportTableExcel(rows: any[], cols: ExportCol[], filename: string) {
  const head = cols.map(c => `<th style="background:#1e2030;color:#a0aec0;font-weight:600">${c.label}</th>`).join("");
  const body = rows.map(row =>
    `<tr>${cols.map(c => {
      const raw = row[c.key] ?? "";
      const val = c.format ? c.format(raw) : String(raw);
      return `<td>${val}</td>`;
    }).join("")}</tr>`
  ).join("");
  const html = `<html><head><meta charset="utf-8"/></head><body><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}_${new Date().toISOString().slice(0, 10)}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

const VENDOR_EXPORT_COLS: ExportCol[] = [
  { key: "vendorId", label: "Vendor ID" },
  { key: "companyName", label: "Company Name" },
  { key: "category", label: "Category" },
  { key: "approvalStatus", label: "Status" },
  { key: "contactPerson", label: "Contact Person" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "country", label: "Country" },
  { key: "address", label: "Address" },
  { key: "createdAt", label: "Created At", format: (v) => v ? new Date(v).toLocaleDateString() : "" },
];

const TASK_EXPORT_COLS: ExportCol[] = [
  { key: "taskId", label: "Task ID" },
  { key: "title", label: "Title" },
  { key: "description", label: "Description" },
  { key: "status", label: "Status", format: (v) => v?.replace(/_/g, " ") ?? "" },
  { key: "priority", label: "Priority" },
  { key: "slaBreached", label: "SLA Breached", format: (v) => v ? "Yes" : "No" },
  { key: "dueDate", label: "Due Date", format: (v) => v ? new Date(v).toLocaleDateString() : "" },
  { key: "createdAt", label: "Created At", format: (v) => v ? new Date(v).toLocaleDateString() : "" },
];

const AUDIT_EXPORT_COLS: ExportCol[] = [
  { key: "id", label: "ID" },
  { key: "entityType", label: "Entity Type" },
  { key: "entityId", label: "Entity ID" },
  { key: "action", label: "Action" },
  { key: "description", label: "Description" },
  { key: "userName", label: "User" },
  { key: "createdAt", label: "Timestamp", format: (v) => v ? new Date(v).toLocaleString() : "" },
];

function SummaryCard({ title, value, sub, icon: Icon, color }: any) {
  return (
    <Card className="border-border">
      <CardContent className="px-5 py-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold mt-1">{value ?? "—"}</p>
            {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const REPORT_TYPE_OPTIONS = [
  { value: "vendors", label: "Vendors", color: "text-indigo-400 bg-indigo-500/15 border-indigo-500/25" },
  { value: "tasks", label: "Tasks", color: "text-blue-400 bg-blue-500/15 border-blue-500/25" },
  { value: "audit", label: "Audit Logs", color: "text-white/50 bg-white/[0.07] border-white/[0.12]" },
];

const FREQ_LABELS: Record<string, { label: string; color: string }> = {
  daily: { label: "Daily", color: "text-emerald-400 bg-emerald-500/15 border-emerald-500/25" },
  weekly: { label: "Weekly", color: "text-blue-400 bg-blue-500/15 border-blue-500/25" },
  quarterly: { label: "Quarterly", color: "text-violet-400 bg-violet-500/15 border-violet-500/25" },
};

const DOW_LABELS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const DEFAULT_SCHED_FORM = {
  name: "",
  frequency: "weekly",
  dayOfWeek: 0,
  dayOfMonth: 1,
  reportTypes: ["vendors"],
  recipients: [""],
};

export default function ReportsPage() {
  const { data: settings } = useGetSettings();
  const reportUi = settings as any;

  const [vendorFilters, setVendorFilters] = useState({ status: "", category: "", date_from: "", date_to: "" });
  const [taskFilters, setTaskFilters] = useState({ status: "", priority: "", date_from: "", date_to: "" });
  const [auditFilters, setAuditFilters] = useState({ entity_type: "", date_from: "", date_to: "" });

  const [schedules, setSchedules] = useState<any[]>([]);
  const [schedLoading, setSchedLoading] = useState(false);
  const [schedDialogOpen, setSchedDialogOpen] = useState(false);
  const [editingSched, setEditingSched] = useState<any>(null);
  const [schedForm, setSchedForm] = useState<any>(DEFAULT_SCHED_FORM);
  const [runningId, setRunningId] = useState<number | null>(null);
  const [runResult, setRunResult] = useState<{ id: number; msg: string } | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const { data: vendorsData } = useListVendors({ page: 1, limit: 500 } as any);
  const { data: tasksData } = useListTasks({ page: 1, limit: 500 } as any);
  const { data: auditData } = useListAuditLogs({ page: 1, limit: 50 } as any);

  const vendors = vendorsData?.data ?? [];
  const tasks = tasksData?.data ?? [];
  const auditLogs = (auditData as any)?.data ?? [];

  const filteredVendors = vendors.filter((v: any) => {
    if (vendorFilters.status && v.approvalStatus !== vendorFilters.status) return false;
    if (vendorFilters.category && v.category !== vendorFilters.category) return false;
    if (vendorFilters.date_from && v.createdAt && new Date(v.createdAt) < new Date(vendorFilters.date_from)) return false;
    if (vendorFilters.date_to && v.createdAt && new Date(v.createdAt) > new Date(vendorFilters.date_to)) return false;
    return true;
  });

  const filteredTasks = tasks.filter((t: any) => {
    if (taskFilters.status && t.status !== taskFilters.status) return false;
    if (taskFilters.priority && t.priority !== taskFilters.priority) return false;
    if (taskFilters.date_from && t.createdAt && new Date(t.createdAt) < new Date(taskFilters.date_from)) return false;
    if (taskFilters.date_to && t.createdAt && new Date(t.createdAt) > new Date(taskFilters.date_to)) return false;
    return true;
  });

  const filteredAuditLogs = auditLogs.filter((l: any) => {
    if (auditFilters.entity_type && l.entityType !== auditFilters.entity_type) return false;
    if (auditFilters.date_from && l.createdAt && new Date(l.createdAt) < new Date(auditFilters.date_from)) return false;
    if (auditFilters.date_to && l.createdAt && new Date(l.createdAt) > new Date(auditFilters.date_to)) return false;
    return true;
  });

  const totalVendors = vendorsData?.meta?.total ?? 0;
  const approvedVendors = vendors.filter((v: any) => v.approvalStatus === "approved").length;
  const pendingVendors = vendors.filter((v: any) => v.approvalStatus === "pending").length;
  const rejectedVendors = vendors.filter((v: any) => v.approvalStatus === "rejected").length;
  const totalTasks = tasksData?.meta?.total ?? 0;
  const completedTasks = tasks.filter((t: any) => ["approved", "closed"].includes(t.status)).length;
  const overdueTasks = tasks.filter((t: any) => t.dueDate && new Date(t.dueDate) < new Date() && !["approved", "closed"].includes(t.status)).length;
  const slaBreached = tasks.filter((t: any) => t.slaBreached).length;

  // --- Chart data ---
  const getMonthKey = (dt: string) => {
    const d = new Date(dt);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const last6Months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (5 - i));
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleString("default", { month: "short" }),
    };
  });

  const vendorTrendData = last6Months.map(m => ({
    month: m.label,
    Registered: vendors.filter((v: any) => v.createdAt && getMonthKey(v.createdAt) === m.key).length,
    Approved: vendors.filter((v: any) => v.createdAt && getMonthKey(v.createdAt) === m.key && v.approvalStatus === "approved").length,
  }));

  const taskTrendData = last6Months.map(m => ({
    month: m.label,
    Created: tasks.filter((t: any) => t.createdAt && getMonthKey(t.createdAt) === m.key).length,
    Completed: tasks.filter((t: any) => t.createdAt && getMonthKey(t.createdAt) === m.key && ["approved", "closed"].includes(t.status)).length,
  }));

  const vendorStatusData = [
    { name: "Approved", value: approvedVendors, fill: "#10b981" },
    { name: "Pending", value: pendingVendors, fill: "#f59e0b" },
    { name: "Rejected", value: rejectedVendors, fill: "#ef4444" },
  ].filter(d => d.value > 0);

  const taskStatusData = [
    { name: "Draft", value: tasks.filter((t: any) => t.status === "draft").length, fill: "#6b7280" },
    { name: "Open", value: tasks.filter((t: any) => t.status === "open").length, fill: "#6366f1" },
    { name: "In Progress", value: tasks.filter((t: any) => t.status === "in_progress").length, fill: "#3b82f6" },
    { name: "Pending", value: tasks.filter((t: any) => t.status === "pending_approval").length, fill: "#f59e0b" },
    { name: "Approved", value: tasks.filter((t: any) => t.status === "approved").length, fill: "#10b981" },
    { name: "Rejected", value: tasks.filter((t: any) => t.status === "rejected").length, fill: "#ef4444" },
    { name: "Closed", value: tasks.filter((t: any) => t.status === "closed").length, fill: "#14b8a6" },
  ].filter(d => d.value > 0);

  const taskPriorityData = [
    { name: "Critical", value: tasks.filter((t: any) => t.priority === "critical").length, fill: "#ef4444" },
    { name: "High", value: tasks.filter((t: any) => t.priority === "high").length, fill: "#f97316" },
    { name: "Medium", value: tasks.filter((t: any) => t.priority === "medium").length, fill: "#f59e0b" },
    { name: "Low", value: tasks.filter((t: any) => t.priority === "low").length, fill: "#6b7280" },
  ].filter(d => d.value > 0);

  const CHART_TOOLTIP = {
    contentStyle: { background: "#1a1d2e", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, fontSize: 11 },
    labelStyle: { color: "rgba(255,255,255,0.7)", marginBottom: 4 },
    itemStyle: { color: "rgba(255,255,255,0.6)" },
    cursor: { fill: "rgba(255,255,255,0.04)" },
  };
  const CHART_AXIS = {
    tick: { fill: "rgba(255,255,255,0.35)", fontSize: 10 },
    axisLine: false as const,
    tickLine: false as const,
  };

  const powerbiEnabled = (settings as any)?.powerbiEnabled;
  const powerbiEmbedUrl = (settings as any)?.powerbiEmbedUrl;
  const chartsPublished = reportUi?.reportsChartsPublished ?? true;
  const exportsPublished = reportUi?.reportsExportsPublished ?? true;
  const vendorsTrendPublished = reportUi?.reportsVendorsTrendPublished ?? true;
  const tasksTrendPublished = reportUi?.reportsTasksTrendPublished ?? true;
  const vendorStatusPublished = reportUi?.reportsVendorStatusPublished ?? true;
  const taskStatusPublished = reportUi?.reportsTaskStatusPublished ?? true;
  const taskPriorityPublished = reportUi?.reportsTaskPriorityPublished ?? true;

  const fetchSchedules = () => {
    const token = localStorage.getItem("vendora_access");
    setSchedLoading(true);
    fetch(`${BASE_URL}/api/report-schedules`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => setSchedules(Array.isArray(data) ? data : []))
      .catch(() => setSchedules([]))
      .finally(() => setSchedLoading(false));
  };

  useEffect(() => { fetchSchedules(); }, []);

  const handleExport = (path: string, filters: Record<string, string>, filename: string) => {
    const token = localStorage.getItem("vendora_access");
    const url = buildExportUrl(path, filters);
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(blob => {
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = `${filename}_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(blobUrl);
      });
  };

  const openCreateSched = () => {
    setEditingSched(null);
    setSchedForm(DEFAULT_SCHED_FORM);
    setSchedDialogOpen(true);
  };

  const openEditSched = (s: any) => {
    setEditingSched(s);
    setSchedForm({
      name: s.name, frequency: s.frequency,
      dayOfWeek: s.dayOfWeek ?? 0,
      dayOfMonth: s.dayOfMonth ?? 1,
      reportTypes: s.reportTypes || [],
      recipients: s.recipients?.length ? s.recipients : [""],
    });
    setSchedDialogOpen(true);
  };

  const handleSaveSched = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("vendora_access");
    const cleanRecipients = schedForm.recipients.filter((r: string) => r.trim());
    if (!cleanRecipients.length) return alert("Add at least one recipient email.");
    if (!schedForm.reportTypes.length) return alert("Select at least one report type.");

    const body = { ...schedForm, recipients: cleanRecipients };
    const url = editingSched
      ? `${BASE_URL}/api/report-schedules/${editingSched.id}`
      : `${BASE_URL}/api/report-schedules`;
    const method = editingSched ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    if (res.ok) { setSchedDialogOpen(false); fetchSchedules(); }
  };

  const handleDeleteSched = async (id: number) => {
    if (!confirm("Delete this schedule?")) return;
    const token = localStorage.getItem("vendora_access");
    await fetch(`${BASE_URL}/api/report-schedules/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    fetchSchedules();
  };

  const handleRunNow = async (id: number) => {
    setRunningId(id);
    const token = localStorage.getItem("vendora_access");
    const res = await fetch(`${BASE_URL}/api/report-schedules/${id}/run`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    setRunResult({ id, msg: data.message ?? "Done" });
    setRunningId(null);
    fetchSchedules();
    setTimeout(() => setRunResult(null), 5000);
  };

  const handleToggleActive = async (s: any) => {
    setTogglingId(s.id);
    const token = localStorage.getItem("vendora_access");
    await fetch(`${BASE_URL}/api/report-schedules/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ isActive: !s.isActive }),
    });
    setTogglingId(null);
    fetchSchedules();
  };

  const toggleReportType = (val: string) => {
    setSchedForm((f: any) => ({
      ...f,
      reportTypes: f.reportTypes.includes(val)
        ? f.reportTypes.filter((t: string) => t !== val)
        : [...f.reportTypes, val],
    }));
  };

  return (
    <Layout>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Export data, schedule automated reports, and view embedded analytics"
        action={
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 text-xs h-8"
            onClick={() => exportPageAsPDF("reports-board", "VendoraFlow — Reports Summary")}
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF
          </Button>
        }
      />

      <div id="reports-board" className="p-6 space-y-5">
        {/* Summary strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SummaryCard title="Total Vendors" value={totalVendors} sub={`${approvedVendors} approved`} icon={Building2} color="text-indigo-400 bg-indigo-500/15" />
          <SummaryCard title="Pending Onboarding" value={pendingVendors} sub="awaiting review" icon={Clock} color="text-amber-400 bg-amber-500/15" />
          <SummaryCard title="Total Tasks" value={totalTasks} sub={`${completedTasks} completed`} icon={ClipboardList} color="text-blue-400 bg-blue-500/15" />
          <SummaryCard title="SLA Breached" value={slaBreached} sub={`${overdueTasks} overdue`} icon={AlertTriangle} color="text-rose-400 bg-rose-500/15" />
        </div>

        {/* ── VISUAL ANALYTICS PANEL ── */}
        {chartsPublished && (vendors.length > 0 || tasks.length > 0) && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-3.5 h-3.5 text-primary" />
              <p className="text-xs font-semibold text-foreground">Visual Analytics</p>
              <div className="flex-1 h-px bg-border" />
            </div>

            {/* Row 1 — Vendor Onboarding Trend + Vendor Status */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Area chart: vendor trend */}
              {vendorsTrendPublished && (
              <Card className="border-border md:col-span-2">
                <CardHeader className="pb-0 pt-4 px-5">
                  <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                    Vendor Onboarding — Last 6 Months
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-2 px-2 pb-3">
                  <ResponsiveContainer width="100%" height={160}>
                    <AreaChart data={vendorTrendData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gReg" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gApp" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis dataKey="month" {...CHART_AXIS} />
                      <YAxis {...CHART_AXIS} allowDecimals={false} />
                      <Tooltip {...CHART_TOOLTIP} />
                      <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11, paddingTop: 4 }} />
                      <Area type="monotone" dataKey="Registered" stroke="#6366f1" strokeWidth={2} fill="url(#gReg)" dot={false} activeDot={{ r: 4 }} />
                      <Area type="monotone" dataKey="Approved" stroke="#10b981" strokeWidth={2} fill="url(#gApp)" dot={false} activeDot={{ r: 4 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
              )}

              {/* Donut: vendor status */}
              {vendorStatusPublished && (
              <Card className="border-border">
                <CardHeader className="pb-0 pt-4 px-5">
                  <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                    Vendor Status
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-1 pb-3 flex flex-col items-center">
                  {vendorStatusData.length > 0 ? (
                    <>
                      <ResponsiveContainer width="100%" height={120}>
                        <PieChart>
                          <Pie data={vendorStatusData} cx="50%" cy="50%" innerRadius={34} outerRadius={54} paddingAngle={3} dataKey="value" strokeWidth={0}>
                            {vendorStatusData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                          </Pie>
                          <Tooltip {...CHART_TOOLTIP} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-1">
                        {vendorStatusData.map(d => (
                          <div key={d.name} className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: d.fill }} />
                            <span className="text-[10px] text-muted-foreground">{d.name} <strong className="text-foreground">{d.value}</strong></span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-center h-32 text-muted-foreground text-xs">No vendor data yet</div>
                  )}
                </CardContent>
              </Card>
              )}
            </div>

            {/* Row 2 — Task Trend + Task Status + Priority */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Area chart: task trend */}
              {tasksTrendPublished && (
              <Card className="border-border md:col-span-2">
                <CardHeader className="pb-0 pt-4 px-5">
                  <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5 text-blue-400" />
                    Task Activity — Last 6 Months
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-2 px-2 pb-3">
                  <ResponsiveContainer width="100%" height={160}>
                    <AreaChart data={taskTrendData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gCre" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gCom" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis dataKey="month" {...CHART_AXIS} />
                      <YAxis {...CHART_AXIS} allowDecimals={false} />
                      <Tooltip {...CHART_TOOLTIP} />
                      <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11, paddingTop: 4 }} />
                      <Area type="monotone" dataKey="Created" stroke="#3b82f6" strokeWidth={2} fill="url(#gCre)" dot={false} activeDot={{ r: 4 }} />
                      <Area type="monotone" dataKey="Completed" stroke="#10b981" strokeWidth={2} fill="url(#gCom)" dot={false} activeDot={{ r: 4 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
              )}

              {/* Stacked: task status + priority */}
              <div className="space-y-3">
                {/* Task status mini bar */}
                {taskStatusPublished && (
                <Card className="border-border">
                  <CardHeader className="pb-0 pt-3 px-4">
                    <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                      <ClipboardList className="w-3.5 h-3.5 text-blue-400" />
                      By Status
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-1 px-2 pb-2">
                    {taskStatusData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={90}>
                        <BarChart data={taskStatusData} layout="vertical" margin={{ top: 0, right: 24, left: 4, bottom: 0 }} barSize={7}>
                          <XAxis type="number" {...CHART_AXIS} hide />
                          <YAxis type="category" dataKey="name" {...CHART_AXIS} width={64} />
                          <Tooltip {...CHART_TOOLTIP} />
                          <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                            {taskStatusData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-20 text-muted-foreground text-xs">No task data yet</div>
                    )}
                  </CardContent>
                </Card>
                )}

                {/* Task priority mini bar */}
                {taskPriorityPublished && (
                <Card className="border-border">
                  <CardHeader className="pb-0 pt-3 px-4">
                    <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      By Priority
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-1 px-2 pb-2">
                    {taskPriorityData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={70}>
                        <BarChart data={taskPriorityData} layout="vertical" margin={{ top: 0, right: 24, left: 4, bottom: 0 }} barSize={7}>
                          <XAxis type="number" {...CHART_AXIS} hide />
                          <YAxis type="category" dataKey="name" {...CHART_AXIS} width={50} />
                          <Tooltip {...CHART_TOOLTIP} />
                          <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                            {taskPriorityData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-16 text-muted-foreground text-xs">No task data yet</div>
                    )}
                  </CardContent>
                </Card>
                )}
              </div>
            </div>
          </div>
        )}

        <Tabs defaultValue="vendors">
          <TabsList className="text-xs h-8">
            <TabsTrigger value="vendors" className="gap-1.5"><Building2 className="w-3.5 h-3.5" />Vendors</TabsTrigger>
            <TabsTrigger value="tasks" className="gap-1.5"><ClipboardList className="w-3.5 h-3.5" />Tasks</TabsTrigger>
            <TabsTrigger value="audit" className="gap-1.5"><Shield className="w-3.5 h-3.5" />Audit Logs</TabsTrigger>
            <TabsTrigger value="schedules" className="gap-1.5"><CalendarClock className="w-3.5 h-3.5" />Schedules {schedules.length > 0 && <span className="ml-0.5 bg-primary/20 text-primary rounded-full px-1.5 text-[10px]">{schedules.length}</span>}</TabsTrigger>
            {powerbiEnabled && (
              <TabsTrigger value="powerbi" className="gap-1.5"><BarChart3 className="w-3.5 h-3.5" />Power BI</TabsTrigger>
            )}
          </TabsList>

          {/* VENDORS TAB */}
          <TabsContent value="vendors" className="mt-4 space-y-4">
            {exportsPublished && (
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    Vendor Export
                    {filteredVendors.length > 0 && (
                      <span className="text-[10px] font-normal text-muted-foreground bg-muted/40 px-1.5 py-0.5 rounded-full">
                        {filteredVendors.length} records
                      </span>
                    )}
                  </CardTitle>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm" variant="outline"
                      className="h-7 gap-1.5 text-xs"
                      disabled={filteredVendors.length === 0}
                      onClick={() => exportTableCSV(filteredVendors, VENDOR_EXPORT_COLS, "vendors")}
                    >
                      <FileDown className="w-3.5 h-3.5" /> CSV
                    </Button>
                    <Button
                      size="sm"
                      className="h-7 gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={filteredVendors.length === 0}
                      onClick={() => exportTableExcel(filteredVendors, VENDOR_EXPORT_COLS, "vendors")}
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Status</Label>
                    <select value={vendorFilters.status} onChange={e => setVendorFilters(f => ({ ...f, status: e.target.value }))} className="w-full h-8 text-xs border border-border rounded px-2 bg-background">
                      <option value="">All Statuses</option>
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Category</Label>
                    <select value={vendorFilters.category} onChange={e => setVendorFilters(f => ({ ...f, category: e.target.value }))} className="w-full h-8 text-xs border border-border rounded px-2 bg-background">
                      <option value="">All Categories</option>
                      <option value="new">New</option>
                      <option value="existing">Existing</option>
                      <option value="preferred">Preferred</option>
                      <option value="blacklisted">Blacklisted</option>
                    </select>
                  </div>
                  <div className="space-y-1"><Label className="text-xs">From Date</Label><Input type="date" value={vendorFilters.date_from} onChange={e => setVendorFilters(f => ({ ...f, date_from: e.target.value }))} className="h-8 text-xs" /></div>
                  <div className="space-y-1"><Label className="text-xs">To Date</Label><Input type="date" value={vendorFilters.date_to} onChange={e => setVendorFilters(f => ({ ...f, date_to: e.target.value }))} className="h-8 text-xs" /></div>
                </div>
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-xs">
                    <thead><tr className="bg-muted/30 border-b border-border">{["Vendor ID", "Company", "Category", "Status", "Contact", "Email", "Created"].map(h => <th key={h} className="text-left px-3 py-2 font-medium text-muted-foreground">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-border">
                      {filteredVendors.slice(0, 20).map((v: any) => (
                        <tr key={v.id} className="hover:bg-muted/20">
                          <td className="px-3 py-2 font-mono text-[10px]">{v.vendorId}</td>
                          <td className="px-3 py-2 font-medium">{v.companyName}</td>
                          <td className="px-3 py-2 capitalize">{v.category}</td>
                          <td className="px-3 py-2"><Badge variant="outline" className={cn("text-[10px]", v.approvalStatus === "approved" ? "text-emerald-400 bg-emerald-500/15 border-emerald-500/25" : v.approvalStatus === "rejected" ? "text-rose-400 bg-rose-500/15 border-rose-500/25" : "text-amber-400 bg-amber-500/15 border-amber-500/25")}>{v.approvalStatus}</Badge></td>
                          <td className="px-3 py-2">{v.contactPerson}</td>
                          <td className="px-3 py-2 text-muted-foreground">{v.email}</td>
                          <td className="px-3 py-2 text-muted-foreground">{v.createdAt ? new Date(v.createdAt).toLocaleDateString() : "—"}</td>
                        </tr>
                      ))}
                      {filteredVendors.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">{vendors.length === 0 ? "Loading..." : "No vendors match the selected filters"}</td></tr>}
                    </tbody>
                  </table>
                  {filteredVendors.length > 20 && <p className="text-center text-xs text-muted-foreground py-2 border-t border-border">Showing 20 of {filteredVendors.length} — use CSV or Excel export for all rows</p>}
                </div>
              </CardContent>
            </Card>
            )}
          </TabsContent>

          {/* TASKS TAB */}
          <TabsContent value="tasks" className="mt-4 space-y-4">
            {exportsPublished && (
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-blue-400" />
                    Task Export
                    {filteredTasks.length > 0 && (
                      <span className="text-[10px] font-normal text-muted-foreground bg-muted/40 px-1.5 py-0.5 rounded-full">
                        {filteredTasks.length} records
                      </span>
                    )}
                  </CardTitle>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm" variant="outline"
                      className="h-7 gap-1.5 text-xs"
                      disabled={filteredTasks.length === 0}
                      onClick={() => exportTableCSV(filteredTasks, TASK_EXPORT_COLS, "tasks")}
                    >
                      <FileDown className="w-3.5 h-3.5" /> CSV
                    </Button>
                    <Button
                      size="sm"
                      className="h-7 gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                      disabled={filteredTasks.length === 0}
                      onClick={() => exportTableExcel(filteredTasks, TASK_EXPORT_COLS, "tasks")}
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  <div className="space-y-1"><Label className="text-xs">Status</Label>
                    <select value={taskFilters.status} onChange={e => setTaskFilters(f => ({ ...f, status: e.target.value }))} className="w-full h-8 text-xs border border-border rounded px-2 bg-background">
                      <option value="">All Statuses</option>
                      <option value="draft">Draft</option><option value="open">Open</option>
                      <option value="in_progress">In Progress</option><option value="pending_approval">Pending Approval</option>
                      <option value="approved">Approved</option><option value="rejected">Rejected</option>
                    </select>
                  </div>
                  <div className="space-y-1"><Label className="text-xs">Priority</Label>
                    <select value={taskFilters.priority} onChange={e => setTaskFilters(f => ({ ...f, priority: e.target.value }))} className="w-full h-8 text-xs border border-border rounded px-2 bg-background">
                      <option value="">All Priorities</option>
                      <option value="critical">Critical</option><option value="high">High</option>
                      <option value="medium">Medium</option><option value="low">Low</option>
                    </select>
                  </div>
                  <div className="space-y-1"><Label className="text-xs">From Date</Label><Input type="date" value={taskFilters.date_from} onChange={e => setTaskFilters(f => ({ ...f, date_from: e.target.value }))} className="h-8 text-xs" /></div>
                  <div className="space-y-1"><Label className="text-xs">To Date</Label><Input type="date" value={taskFilters.date_to} onChange={e => setTaskFilters(f => ({ ...f, date_to: e.target.value }))} className="h-8 text-xs" /></div>
                </div>
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-xs">
                    <thead><tr className="bg-muted/30 border-b border-border">{["Task ID", "Title", "Status", "Priority", "SLA", "Due Date", "Created"].map(h => <th key={h} className="text-left px-3 py-2 font-medium text-muted-foreground">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-border">
                      {filteredTasks.slice(0, 20).map((t: any) => (
                        <tr key={t.id} className="hover:bg-muted/20">
                          <td className="px-3 py-2 font-mono text-[10px]">{t.taskId}</td>
                          <td className="px-3 py-2 font-medium max-w-48 truncate">{t.title}</td>
                          <td className="px-3 py-2 capitalize">{t.status?.replace(/_/g, " ")}</td>
                          <td className="px-3 py-2"><Badge variant="outline" className={cn("text-[10px]", t.priority === "critical" ? "text-rose-400 bg-rose-500/15 border-rose-500/25" : t.priority === "high" ? "text-orange-400 bg-orange-500/15 border-orange-500/25" : t.priority === "medium" ? "text-amber-400 bg-amber-500/15 border-amber-500/25" : "text-white/40 bg-white/[0.06] border-white/[0.10]")}>{t.priority}</Badge></td>
                          <td className="px-3 py-2">{t.slaBreached ? <span className="text-rose-400 font-medium">Breached</span> : <span className="text-emerald-400">OK</span>}</td>
                          <td className="px-3 py-2 text-muted-foreground">{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : "—"}</td>
                          <td className="px-3 py-2 text-muted-foreground">{t.createdAt ? new Date(t.createdAt).toLocaleDateString() : "—"}</td>
                        </tr>
                      ))}
                      {filteredTasks.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">{tasks.length === 0 ? "Loading..." : "No tasks match the selected filters"}</td></tr>}
                    </tbody>
                  </table>
                  {filteredTasks.length > 20 && <p className="text-center text-xs text-muted-foreground py-2 border-t border-border">Showing 20 of {filteredTasks.length} — use CSV or Excel export for all rows</p>}
                </div>
              </CardContent>
            </Card>
            )}
          </TabsContent>

          {/* AUDIT TAB */}
          <TabsContent value="audit" className="mt-4 space-y-4">
            {exportsPublished && (
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-white/40" />
                    Audit Log Export
                    {filteredAuditLogs.length > 0 && (
                      <span className="text-[10px] font-normal text-muted-foreground bg-muted/40 px-1.5 py-0.5 rounded-full">
                        {filteredAuditLogs.length} records
                      </span>
                    )}
                  </CardTitle>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm" variant="outline"
                      className="h-7 gap-1.5 text-xs"
                      disabled={filteredAuditLogs.length === 0}
                      onClick={() => exportTableCSV(filteredAuditLogs, AUDIT_EXPORT_COLS, "audit_log")}
                    >
                      <FileDown className="w-3.5 h-3.5" /> CSV
                    </Button>
                    <Button
                      size="sm"
                      className="h-7 gap-1.5 text-xs"
                      disabled={filteredAuditLogs.length === 0}
                      onClick={() => exportTableExcel(filteredAuditLogs, AUDIT_EXPORT_COLS, "audit_log")}
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
                  <div className="space-y-1"><Label className="text-xs">Entity Type</Label>
                    <select value={auditFilters.entity_type} onChange={e => setAuditFilters(f => ({ ...f, entity_type: e.target.value }))} className="w-full h-8 text-xs border border-border rounded px-2 bg-background">
                      <option value="">All Entities</option>
                      <option value="vendor">Vendor</option><option value="task">Task</option>
                      <option value="user">User</option><option value="form">Form</option><option value="settings">Settings</option>
                    </select>
                  </div>
                  <div className="space-y-1"><Label className="text-xs">From Date</Label><Input type="date" value={auditFilters.date_from} onChange={e => setAuditFilters(f => ({ ...f, date_from: e.target.value }))} className="h-8 text-xs" /></div>
                  <div className="space-y-1"><Label className="text-xs">To Date</Label><Input type="date" value={auditFilters.date_to} onChange={e => setAuditFilters(f => ({ ...f, date_to: e.target.value }))} className="h-8 text-xs" /></div>
                </div>
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-xs">
                    <thead><tr className="bg-muted/30 border-b border-border">{["Entity", "Action", "Description", "User", "Time"].map(h => <th key={h} className="text-left px-3 py-2 font-medium text-muted-foreground">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-border">
                      {filteredAuditLogs.map((l: any) => (
                        <tr key={l.id} className="hover:bg-muted/20">
                          <td className="px-3 py-2"><span className="capitalize">{l.entityType}</span><span className="text-muted-foreground ml-1">#{l.entityId}</span></td>
                          <td className="px-3 py-2"><Badge variant="outline" className="text-[10px] capitalize">{l.action}</Badge></td>
                          <td className="px-3 py-2 max-w-64 truncate text-muted-foreground">{l.description}</td>
                          <td className="px-3 py-2">{l.userName ?? "System"}</td>
                          <td className="px-3 py-2 text-muted-foreground text-[10px]">{l.createdAt ? new Date(l.createdAt).toLocaleString() : "—"}</td>
                        </tr>
                      ))}
                      {filteredAuditLogs.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-muted-foreground">{auditLogs.length === 0 ? "No audit logs" : "No logs match the selected filters"}</td></tr>}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
            )}
          </TabsContent>

          {/* SCHEDULES TAB */}
          <TabsContent value="schedules" className="mt-4">
            <div className="space-y-4">
              {/* SMTP warning */}
              {!(settings as any)?.smtpHost && (
                <div className="flex items-start gap-3 p-3.5 rounded-lg border border-amber-500/25 bg-amber-500/8">
                  <MailWarning className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-amber-400">SMTP not configured</p>
                    <p className="text-xs text-amber-400/70 mt-0.5">
                      Schedules will generate reports but cannot send emails until SMTP is set up.
                      Go to <strong>Settings → Email</strong> to configure.
                    </p>
                  </div>
                </div>
              )}
              {(settings as any)?.smtpHost && (
                <div className="flex items-center gap-2 p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/8">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <p className="text-xs text-emerald-400">
                    Email delivery active via <strong>{(settings as any).smtpHost}</strong>
                    {(settings as any).smtpFrom ? ` · from ${(settings as any).smtpFrom}` : ""}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Automated Report Schedules</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    CSV reports are generated and emailed on your chosen cadence. The scheduler checks every hour.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={fetchSchedules} className="p-1.5 rounded hover:bg-muted text-muted-foreground" title="Refresh">
                    <RefreshCw className={cn("w-3.5 h-3.5", schedLoading && "animate-spin")} />
                  </button>
                  <Button size="sm" className="gap-1.5" onClick={openCreateSched}>
                    <Plus className="w-3.5 h-3.5" /> New Schedule
                  </Button>
                </div>
              </div>

              {schedLoading && schedules.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-muted-foreground text-sm gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading schedules...
                </div>
              ) : schedules.length === 0 ? (
                <div className="border-2 border-dashed border-border rounded-xl p-12 text-center">
                  <div className="w-14 h-14 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CalendarClock className="w-7 h-7 text-muted-foreground/40" />
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">No schedules yet</p>
                  <p className="text-xs text-muted-foreground/60 mt-1 mb-4">
                    Automate vendor, task, and audit reports to be emailed to your team on a set cadence
                  </p>
                  <Button size="sm" className="gap-1.5" onClick={openCreateSched}>
                    <Plus className="w-3.5 h-3.5" /> Create First Schedule
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {schedules.map(s => {
                    const freqCfg = FREQ_LABELS[s.frequency] ?? { label: s.frequency, color: "text-white/45 bg-white/[0.07] border-white/[0.12]" };
                    const isRunning = runningId === s.id;
                    const isToggling = togglingId === s.id;
                    const result = runResult?.id === s.id ? runResult : null;
                    const nextRelative = s.nextRunAt ? relativeTime(s.nextRunAt) : null;
                    const lastRelative = s.lastRunAt ? relativeTime(s.lastRunAt) : null;

                    return (
                      <Card key={s.id} className={cn("border-border transition-opacity", !s.isActive && "opacity-60")}>
                        <CardContent className="px-4 py-3.5">
                          <div className="flex items-start justify-between gap-4">
                            {/* Left: info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-semibold text-sm">{s.name}</p>
                                <Badge variant="outline" className={cn("text-[10px]", freqCfg.color)}>{freqCfg.label}</Badge>
                                <Badge variant="outline" className="text-[10px] text-primary bg-primary/10 border-primary/20">
                                  Manual run available
                                </Badge>
                                {s.frequency === "weekly" && s.dayOfWeek != null && (
                                  <span className="text-[10px] text-muted-foreground">every {DOW_LABELS[s.dayOfWeek]}</span>
                                )}
                                {!s.isActive && (
                                  <Badge variant="outline" className="text-[10px] text-amber-400 bg-amber-500/10 border-amber-500/25">
                                    Paused
                                  </Badge>
                                )}
                              </div>

                              {/* Report type pills */}
                              <div className="flex flex-wrap gap-1 mt-2">
                                {(s.reportTypes || []).map((t: string) => {
                                  const opt = REPORT_TYPE_OPTIONS.find(o => o.value === t);
                                  return (
                                    <span key={t} className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium", opt?.color ?? "text-white/45 bg-white/[0.07] border-white/[0.12]")}>
                                      {opt?.label ?? t}
                                    </span>
                                  );
                                })}
                              </div>

                              {/* Meta row */}
                              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1.5">
                                  <Mail className="w-3 h-3 shrink-0" />
                                  <span className="truncate max-w-64">{(s.recipients || []).join(", ")}</span>
                                </span>
                                {s.isActive && nextRelative && (
                                  <span className="flex items-center gap-1.5">
                                    <Timer className="w-3 h-3 shrink-0" />
                                    Next run {nextRelative}
                                    <span className="text-muted-foreground/50">
                                      ({new Date(s.nextRunAt).toLocaleDateString()})
                                    </span>
                                  </span>
                                )}
                                {lastRelative && (
                                  <span className="flex items-center gap-1.5">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                                    Last ran {lastRelative}
                                  </span>
                                )}
                              </div>

                              {/* Run result toast */}
                              {result && (
                                <p className="text-xs text-emerald-400 mt-2 flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-lg">
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  {result.msg}
                                </p>
                              )}
                            </div>

                            {/* Right: actions */}
                            <div className="flex items-center gap-1 shrink-0">
                              {/* Pause / Resume */}
                              <button
                                onClick={() => handleToggleActive(s)}
                                disabled={isToggling}
                                className={cn(
                                  "p-1.5 rounded hover:bg-muted transition-colors",
                                  s.isActive
                                    ? "text-emerald-400 hover:text-amber-400"
                                    : "text-amber-400 hover:text-emerald-400"
                                )}
                                title={s.isActive ? "Pause schedule" : "Resume schedule"}
                              >
                                {isToggling
                                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  : s.isActive
                                    ? <PauseCircle className="w-3.5 h-3.5" />
                                    : <PlayCircle className="w-3.5 h-3.5" />
                                }
                              </button>

                              {/* Run now */}
                              <button
                                onClick={() => handleRunNow(s.id)}
                                disabled={isRunning}
                                className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors"
                                title="Run now and send report immediately"
                              >
                                {isRunning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                              </button>

                              <button onClick={() => openEditSched(s)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground" title="Edit">
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => handleDeleteSched(s.id)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-destructive" title="Delete">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}

              {/* Info footer */}
              <div className="text-xs text-muted-foreground/50 flex items-center gap-1.5 pt-1">
                <Clock className="w-3 h-3 shrink-0" />
                The scheduler runs every hour — daily reports deliver at 6 AM UTC.
              </div>
            </div>
          </TabsContent>

          {/* POWER BI TAB */}
          {powerbiEnabled && (
            <TabsContent value="powerbi" className="mt-4">
              <Card className="border-border">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm flex items-center gap-2"><BarChart3 className="w-4 h-4 text-amber-400" />Power BI Report</CardTitle>
                    {powerbiEmbedUrl && (
                      <a href={powerbiEmbedUrl} target="_blank" rel="noopener noreferrer">
                        <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs"><ExternalLink className="w-3.5 h-3.5" /> Open in Power BI</Button>
                      </a>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {powerbiEmbedUrl ? (
                    <iframe title="Power BI Report" src={powerbiEmbedUrl} className="w-full rounded-lg border border-border" style={{ height: "600px" }} allowFullScreen />
                  ) : (
                    <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-border rounded-lg">
                      <BarChart3 className="w-10 h-10 text-muted-foreground/40 mb-3" />
                      <p className="text-sm font-medium text-muted-foreground">No embed URL configured</p>
                      <p className="text-xs text-muted-foreground mt-1">Go to Settings → Power BI to configure the embed URL</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>

      {/* Schedule Dialog */}
      <Dialog open={schedDialogOpen} onOpenChange={setSchedDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSched ? "Edit Schedule" : "New Report Schedule"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveSched} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Schedule Name *</Label>
              <Input value={schedForm.name} onChange={e => setSchedForm((f: any) => ({ ...f, name: e.target.value }))} placeholder="e.g. Weekly Vendor Summary" required />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Frequency *</Label>
              <div className="grid grid-cols-3 gap-2">
                {[{ value: "daily", label: "Daily", desc: "Every day at 6 AM" }, { value: "weekly", label: "Weekly", desc: "Once per week" }, { value: "quarterly", label: "Quarterly", desc: "Once per quarter" }].map(({ value, label, desc }) => (
                  <button key={value} type="button" onClick={() => setSchedForm((f: any) => ({ ...f, frequency: value }))}
                    className={cn("p-3 rounded-lg border text-left transition-all", schedForm.frequency === value ? "border-primary bg-primary/5" : "border-border hover:border-primary/50")}>
                    <p className="text-xs font-semibold">{label}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {schedForm.frequency === "weekly" && (
              <div className="space-y-1.5">
                <Label className="text-xs">Day of Week</Label>
                <select value={schedForm.dayOfWeek} onChange={e => setSchedForm((f: any) => ({ ...f, dayOfWeek: parseInt(e.target.value) }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  {DOW_LABELS.map((d, i) => <option key={i} value={i}>{d}</option>)}
                </select>
              </div>
            )}

            {schedForm.frequency === "quarterly" && (
              <div className="space-y-1.5">
                <Label className="text-xs">Day of Month (1–28)</Label>
                <Input type="number" min={1} max={28} value={schedForm.dayOfMonth} onChange={e => setSchedForm((f: any) => ({ ...f, dayOfMonth: parseInt(e.target.value) }))} />
              </div>
            )}

            <div className="space-y-2">
              <Label className="text-xs">Report Types *</Label>
              <div className="flex gap-2 flex-wrap">
                {REPORT_TYPE_OPTIONS.map(opt => (
                  <button key={opt.value} type="button" onClick={() => toggleReportType(opt.value)}
                    className={cn("px-3 py-1.5 rounded-lg border text-xs font-medium transition-all", schedForm.reportTypes.includes(opt.value) ? opt.color + " border-current" : "border-border text-muted-foreground hover:border-primary/50")}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Recipients *</Label>
              <div className="space-y-2">
                {schedForm.recipients.map((r: string, i: number) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      type="email"
                      value={r}
                      onChange={e => {
                        const updated = [...schedForm.recipients];
                        updated[i] = e.target.value;
                        setSchedForm((f: any) => ({ ...f, recipients: updated }));
                      }}
                      placeholder="email@company.com"
                      className="flex-1"
                    />
                    {schedForm.recipients.length > 1 && (
                      <button type="button" onClick={() => setSchedForm((f: any) => ({ ...f, recipients: f.recipients.filter((_: any, j: number) => j !== i) }))}
                        className="p-2 rounded hover:bg-muted text-muted-foreground hover:text-destructive">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" className="gap-1.5 h-7 text-xs"
                  onClick={() => setSchedForm((f: any) => ({ ...f, recipients: [...f.recipients, ""] }))}>
                  <Plus className="w-3 h-3" /> Add Recipient
                </Button>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSchedDialogOpen(false)}>Cancel</Button>
              <Button type="submit" className="gap-1.5">
                <CalendarClock className="w-3.5 h-3.5" />
                {editingSched ? "Update Schedule" : "Create Schedule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
