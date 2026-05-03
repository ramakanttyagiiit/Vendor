import { useState } from "react";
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
import {
  Download, BarChart3, Building2, ClipboardList, Shield,
  TrendingUp, CheckCircle2, AlertTriangle, Clock, ExternalLink,
  FileSpreadsheet
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE_URL = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

function buildExportUrl(path: string, params: Record<string, string>) {
  const qs = Object.entries(params)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return `${BASE_URL}${path}${qs ? "?" + qs : ""}`;
}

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
            <Icon className="w-4.5 h-4.5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ReportsPage() {
  const { data: settings } = useGetSettings();

  const [vendorFilters, setVendorFilters] = useState({ status: "", category: "", date_from: "", date_to: "" });
  const [taskFilters, setTaskFilters] = useState({ status: "", priority: "", date_from: "", date_to: "" });
  const [auditFilters, setAuditFilters] = useState({ entity_type: "", date_from: "", date_to: "" });

  const { data: vendorsData } = useListVendors({ page: 1, limit: 200 } as any, { query: {} as any });
  const { data: tasksData } = useListTasks({ page: 1, limit: 200 } as any, { query: {} as any });
  const { data: auditData } = useListAuditLogs({ page: 1, limit: 50 } as any, { query: {} as any });

  const vendors = vendorsData?.data ?? [];
  const tasks = tasksData?.data ?? [];
  const auditLogs = (auditData as any)?.data ?? [];

  const totalVendors = vendorsData?.meta?.total ?? 0;
  const approvedVendors = vendors.filter((v: any) => v.approvalStatus === "approved").length;
  const pendingVendors = vendors.filter((v: any) => v.approvalStatus === "pending").length;

  const totalTasks = tasksData?.meta?.total ?? 0;
  const completedTasks = tasks.filter((t: any) => ["approved", "closed"].includes(t.status)).length;
  const overdueTasks = tasks.filter((t: any) => t.dueDate && new Date(t.dueDate) < new Date() && !["approved", "closed"].includes(t.status)).length;
  const slaBreached = tasks.filter((t: any) => t.slaBreached).length;

  const handleVendorExport = () => {
    const token = localStorage.getItem("vendora_access");
    const url = buildExportUrl("/api/reports/export/vendors", vendorFilters);
    const a = document.createElement("a");
    a.href = url;
    a.download = "";
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(blob => {
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = `vendors_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(blobUrl);
      });
  };

  const handleTaskExport = () => {
    const token = localStorage.getItem("vendora_access");
    const url = buildExportUrl("/api/reports/export/tasks", taskFilters);
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(blob => {
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = `tasks_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(blobUrl);
      });
  };

  const handleAuditExport = () => {
    const token = localStorage.getItem("vendora_access");
    const url = buildExportUrl("/api/reports/export/audit", auditFilters);
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(blob => {
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = `audit_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(blobUrl);
      });
  };

  const powerbiEnabled = (settings as any)?.powerbiEnabled;
  const powerbiEmbedUrl = (settings as any)?.powerbiEmbedUrl;

  return (
    <Layout>
      <PageHeader title="Reports & Analytics" subtitle="Export data and view embedded reports" />

      <div className="p-6 space-y-5">
        {/* Summary strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SummaryCard title="Total Vendors" value={totalVendors} sub={`${approvedVendors} approved`} icon={Building2} color="text-indigo-600 bg-indigo-50" />
          <SummaryCard title="Pending Onboarding" value={pendingVendors} sub="awaiting review" icon={Clock} color="text-amber-600 bg-amber-50" />
          <SummaryCard title="Total Tasks" value={totalTasks} sub={`${completedTasks} completed`} icon={ClipboardList} color="text-blue-600 bg-blue-50" />
          <SummaryCard title="SLA Breached" value={slaBreached} sub={`${overdueTasks} overdue`} icon={AlertTriangle} color="text-rose-600 bg-rose-50" />
        </div>

        <Tabs defaultValue="vendors">
          <TabsList className="text-xs h-8">
            <TabsTrigger value="vendors" className="gap-1.5"><Building2 className="w-3.5 h-3.5" />Vendors</TabsTrigger>
            <TabsTrigger value="tasks" className="gap-1.5"><ClipboardList className="w-3.5 h-3.5" />Tasks</TabsTrigger>
            <TabsTrigger value="audit" className="gap-1.5"><Shield className="w-3.5 h-3.5" />Audit Logs</TabsTrigger>
            {powerbiEnabled && (
              <TabsTrigger value="powerbi" className="gap-1.5"><BarChart3 className="w-3.5 h-3.5" />Power BI</TabsTrigger>
            )}
          </TabsList>

          {/* VENDORS TAB */}
          <TabsContent value="vendors" className="mt-4 space-y-4">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    Vendor Export
                  </CardTitle>
                  <Button size="sm" className="h-7 gap-1.5 text-xs" onClick={handleVendorExport}>
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </Button>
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
                  <div className="space-y-1">
                    <Label className="text-xs">From Date</Label>
                    <Input type="date" value={vendorFilters.date_from} onChange={e => setVendorFilters(f => ({ ...f, date_from: e.target.value }))} className="h-8 text-xs" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">To Date</Label>
                    <Input type="date" value={vendorFilters.date_to} onChange={e => setVendorFilters(f => ({ ...f, date_to: e.target.value }))} className="h-8 text-xs" />
                  </div>
                </div>
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-muted/30 border-b border-border">
                        {["Vendor ID", "Company", "Category", "Status", "Contact", "Email", "Created"].map(h => (
                          <th key={h} className="text-left px-3 py-2 font-medium text-muted-foreground">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {vendors.slice(0, 20).map((v: any) => (
                        <tr key={v.id} className="hover:bg-muted/20">
                          <td className="px-3 py-2 font-mono text-[10px]">{v.vendorId}</td>
                          <td className="px-3 py-2 font-medium">{v.companyName}</td>
                          <td className="px-3 py-2 capitalize">{v.category}</td>
                          <td className="px-3 py-2">
                            <Badge variant="outline" className={cn("text-[10px]",
                              v.approvalStatus === "approved" ? "text-emerald-700 bg-emerald-50 border-emerald-200" :
                              v.approvalStatus === "rejected" ? "text-rose-700 bg-rose-50 border-rose-200" :
                              "text-amber-700 bg-amber-50 border-amber-200"
                            )}>{v.approvalStatus}</Badge>
                          </td>
                          <td className="px-3 py-2">{v.contactPerson}</td>
                          <td className="px-3 py-2 text-muted-foreground">{v.email}</td>
                          <td className="px-3 py-2 text-muted-foreground">{v.createdAt ? new Date(v.createdAt).toLocaleDateString() : "—"}</td>
                        </tr>
                      ))}
                      {vendors.length === 0 && (
                        <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">No vendors found</td></tr>
                      )}
                    </tbody>
                  </table>
                  {vendors.length > 20 && (
                    <p className="text-center text-xs text-muted-foreground py-2 border-t border-border">
                      Showing 20 of {vendors.length} — export CSV for full data
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TASKS TAB */}
          <TabsContent value="tasks" className="mt-4 space-y-4">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                    Task Export
                  </CardTitle>
                  <Button size="sm" className="h-7 gap-1.5 text-xs" onClick={handleTaskExport}>
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Status</Label>
                    <select value={taskFilters.status} onChange={e => setTaskFilters(f => ({ ...f, status: e.target.value }))} className="w-full h-8 text-xs border border-border rounded px-2 bg-background">
                      <option value="">All Statuses</option>
                      <option value="draft">Draft</option>
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="pending_approval">Pending Approval</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Priority</Label>
                    <select value={taskFilters.priority} onChange={e => setTaskFilters(f => ({ ...f, priority: e.target.value }))} className="w-full h-8 text-xs border border-border rounded px-2 bg-background">
                      <option value="">All Priorities</option>
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">From Date</Label>
                    <Input type="date" value={taskFilters.date_from} onChange={e => setTaskFilters(f => ({ ...f, date_from: e.target.value }))} className="h-8 text-xs" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">To Date</Label>
                    <Input type="date" value={taskFilters.date_to} onChange={e => setTaskFilters(f => ({ ...f, date_to: e.target.value }))} className="h-8 text-xs" />
                  </div>
                </div>
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-muted/30 border-b border-border">
                        {["Task ID", "Title", "Status", "Priority", "SLA", "Due Date", "Created"].map(h => (
                          <th key={h} className="text-left px-3 py-2 font-medium text-muted-foreground">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {tasks.slice(0, 20).map((t: any) => (
                        <tr key={t.id} className="hover:bg-muted/20">
                          <td className="px-3 py-2 font-mono text-[10px]">{t.taskId}</td>
                          <td className="px-3 py-2 font-medium max-w-48 truncate">{t.title}</td>
                          <td className="px-3 py-2 capitalize">{t.status?.replace(/_/g, " ")}</td>
                          <td className="px-3 py-2">
                            <Badge variant="outline" className={cn("text-[10px]",
                              t.priority === "critical" ? "text-rose-700 bg-rose-50 border-rose-200" :
                              t.priority === "high" ? "text-orange-700 bg-orange-50 border-orange-200" :
                              t.priority === "medium" ? "text-amber-700 bg-amber-50 border-amber-200" :
                              "text-slate-600 bg-slate-50 border-slate-200"
                            )}>{t.priority}</Badge>
                          </td>
                          <td className="px-3 py-2">
                            {t.slaBreached ? <span className="text-rose-600 font-medium">Breached</span> : <span className="text-emerald-600">OK</span>}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : "—"}</td>
                          <td className="px-3 py-2 text-muted-foreground">{t.createdAt ? new Date(t.createdAt).toLocaleDateString() : "—"}</td>
                        </tr>
                      ))}
                      {tasks.length === 0 && (
                        <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">No tasks found</td></tr>
                      )}
                    </tbody>
                  </table>
                  {tasks.length > 20 && (
                    <p className="text-center text-xs text-muted-foreground py-2 border-t border-border">
                      Showing 20 of {tasks.length} — export CSV for full data
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* AUDIT TAB */}
          <TabsContent value="audit" className="mt-4 space-y-4">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-slate-600" />
                    Audit Log Export
                  </CardTitle>
                  <Button size="sm" className="h-7 gap-1.5 text-xs" onClick={handleAuditExport}>
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Entity Type</Label>
                    <select value={auditFilters.entity_type} onChange={e => setAuditFilters(f => ({ ...f, entity_type: e.target.value }))} className="w-full h-8 text-xs border border-border rounded px-2 bg-background">
                      <option value="">All Entities</option>
                      <option value="vendor">Vendor</option>
                      <option value="task">Task</option>
                      <option value="user">User</option>
                      <option value="form">Form</option>
                      <option value="settings">Settings</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">From Date</Label>
                    <Input type="date" value={auditFilters.date_from} onChange={e => setAuditFilters(f => ({ ...f, date_from: e.target.value }))} className="h-8 text-xs" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">To Date</Label>
                    <Input type="date" value={auditFilters.date_to} onChange={e => setAuditFilters(f => ({ ...f, date_to: e.target.value }))} className="h-8 text-xs" />
                  </div>
                </div>
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-muted/30 border-b border-border">
                        {["Entity", "Action", "Description", "User", "Time"].map(h => (
                          <th key={h} className="text-left px-3 py-2 font-medium text-muted-foreground">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {auditLogs.map((l: any) => (
                        <tr key={l.id} className="hover:bg-muted/20">
                          <td className="px-3 py-2">
                            <span className="capitalize">{l.entityType}</span>
                            <span className="text-muted-foreground ml-1">#{l.entityId}</span>
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant="outline" className="text-[10px] capitalize">{l.action}</Badge>
                          </td>
                          <td className="px-3 py-2 max-w-64 truncate text-muted-foreground">{l.description}</td>
                          <td className="px-3 py-2">{l.userName ?? "System"}</td>
                          <td className="px-3 py-2 text-muted-foreground text-[10px]">
                            {l.createdAt ? new Date(l.createdAt).toLocaleString() : "—"}
                          </td>
                        </tr>
                      ))}
                      {auditLogs.length === 0 && (
                        <tr><td colSpan={5} className="text-center py-8 text-muted-foreground">No audit logs</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* POWER BI TAB */}
          {powerbiEnabled && (
            <TabsContent value="powerbi" className="mt-4">
              <Card className="border-border">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-amber-600" />
                      Power BI Report
                    </CardTitle>
                    {powerbiEmbedUrl && (
                      <a href={powerbiEmbedUrl} target="_blank" rel="noopener noreferrer">
                        <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs">
                          <ExternalLink className="w-3.5 h-3.5" /> Open in Power BI
                        </Button>
                      </a>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {powerbiEmbedUrl ? (
                    <iframe
                      title="Power BI Report"
                      src={powerbiEmbedUrl}
                      className="w-full rounded-lg border border-border"
                      style={{ height: "600px" }}
                      allowFullScreen
                    />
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
    </Layout>
  );
}
