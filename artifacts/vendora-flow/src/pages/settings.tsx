import { useState, useEffect } from "react";
import { Layout, PageHeader } from "@/components/layout";
import { applyBrandingColors } from "@/lib/theme";
import {
  useGetSettings, useUpdateSettings,
  useListSlaConfigs, useCreateSlaConfig, useUpdateSlaConfig, useDeleteSlaConfig
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  Plus, Pencil, Trash2, Star, Shield, Quote,
  BarChart3, Palette, Wrench, Lock, CheckCircle2,
  Mail, Key, ShieldCheck, RefreshCw, AlertCircle, Send,
  Webhook, Copy, Eye, EyeOff, Upload, ImageIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE_URL = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

const ALL_PERMISSIONS = [
  { key: "dashboard", label: "Dashboard", desc: "View the main dashboard" },
  { key: "vendors", label: "Vendors", desc: "Manage vendor records" },
  { key: "tasks", label: "Tasks", desc: "View and manage tasks" },
  { key: "forms", label: "Forms", desc: "Create and edit forms" },
  { key: "users", label: "User Management", desc: "Invite and manage users" },
  { key: "reports", label: "Reports", desc: "Access reports and exports" },
  { key: "departments", label: "Departments", desc: "Manage departments" },
  { key: "audit", label: "Audit Log", desc: "View system audit trail" },
  { key: "notifications", label: "Notifications", desc: "Receive notifications" },
  { key: "settings", label: "Settings", desc: "Configure app settings" },
];

export default function SettingsPage() {
  const [slaOpen, setSlaOpen] = useState(false);
  const [editingSla, setEditingSla] = useState<any>(null);
  const [appForm, setAppForm] = useState<any>({});
  const [ssoForm, setSsoForm] = useState<any>({});
  const [quoteForm, setQuoteForm] = useState<any>({});
  const [powerbiForm, setPowerbiForm] = useState<any>({});
  const [reportUiForm, setReportUiForm] = useState<any>({});
  const [smtpForm, setSmtpForm] = useState<any>({});
  const [savedTab, setSavedTab] = useState<string | null>(null);
  const [smtpTestResult, setSmtpTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [smtpTesting, setSmtpTesting] = useState(false);
  const [messagingForm, setMessagingForm] = useState({ slackWebhookUrl: "", msTeamsWebhookUrl: "" });
  const [messagingTestResult, setMessagingTestResult] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [messagingTesting, setMessagingTesting] = useState<string | null>(null);
  const [webhooks, setWebhooks] = useState<any[]>([]);
  const [webhookOpen, setWebhookOpen] = useState(false);
  const [webhookForm, setWebhookForm] = useState({ url: "", secret: "", events: [] as string[] });
  const [webhookTestResult, setWebhookTestResult] = useState<Record<number, { ok: boolean; msg: string }>>({});
  const [webhookTesting, setWebhookTesting] = useState<number | null>(null);
  const [showSecret, setShowSecret] = useState<number | null>(null);
  const [slaForm, setSlaForm] = useState<any>({
    name: "", vendorResponseDays: 7, opsReviewDays: 3, legalReviewDays: 5, subtaskDays: 3, isDefault: false
  });

  // Roles state
  const [roles, setRoles] = useState<any[]>([]);
  const [selectedRole, setSelectedRole] = useState<any>(null);
  const [rolePerms, setRolePerms] = useState<Record<string, boolean>>({});
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [roleForm, setRoleForm] = useState({ name: "", displayName: "", description: "" });
  const [permSaving, setPermSaving] = useState(false);
  const [permSaved, setPermSaved] = useState(false);

  const { data: settings, refetch: refetchSettings } = useGetSettings();
  const { data: slaConfigs, refetch: refetchSla } = useListSlaConfigs();
  const updateSettings = useUpdateSettings();
  const createSla = useCreateSlaConfig();
  const updateSla = useUpdateSlaConfig();
  const deleteSla = useDeleteSlaConfig();

  useEffect(() => {
    if (settings) {
      const s = settings as any;
      setAppForm({ appName: s.appName, logoUrl: s.logoUrl ?? "", primaryColor: s.primaryColor, secondaryColor: s.secondaryColor, accentColor: s.accentColor, theme: s.theme, supportEmail: s.supportEmail ?? "" });
      setSsoForm({ loginMode: s.loginMode ?? "password", ssoEnabled: s.ssoEnabled ?? false, ssoProvider: s.ssoProvider ?? "google", ssoClientId: s.ssoClientId ?? "", ssoClientSecret: "", ssoMetadataUrl: s.ssoMetadataUrl ?? "", ssoRedirectUrl: s.ssoRedirectUrl ?? "" });
      setQuoteForm({ landingQuoteText: s.landingQuoteText ?? "", landingQuoteAuthor: s.landingQuoteAuthor ?? "", landingQuoteAuthorTitle: s.landingQuoteAuthorTitle ?? "" });
      setPowerbiForm({ powerbiEnabled: s.powerbiEnabled ?? false, powerbiWorkspaceId: s.powerbiWorkspaceId ?? "", powerbiReportId: s.powerbiReportId ?? "", powerbiEmbedUrl: s.powerbiEmbedUrl ?? "", powerbiAccessToken: "" });
      setReportUiForm({
        reportsChartsPublished: s.reportsChartsPublished ?? true,
        reportsVendorsTrendPublished: s.reportsVendorsTrendPublished ?? true,
        reportsTasksTrendPublished: s.reportsTasksTrendPublished ?? true,
        reportsVendorStatusPublished: s.reportsVendorStatusPublished ?? true,
        reportsTaskStatusPublished: s.reportsTaskStatusPublished ?? true,
        reportsTaskPriorityPublished: s.reportsTaskPriorityPublished ?? true,
        reportsExportsPublished: s.reportsExportsPublished ?? true,
      });
      setSmtpForm({ smtpEnabled: s.smtpEnabled ?? false, smtpHost: s.smtpHost ?? "", smtpPort: s.smtpPort ?? 587, smtpUsername: s.smtpUsername ?? "", smtpPassword: "", smtpFromEmail: s.smtpFromEmail ?? "", smtpFromName: s.smtpFromName ?? "", smtpUseTls: s.smtpUseTls ?? true });
      setMessagingForm({ slackWebhookUrl: s.slackWebhookUrl ?? "", msTeamsWebhookUrl: s.msTeamsWebhookUrl ?? "" });
    }
  }, [settings]);

  const fetchWebhooks = () => {
    const token = localStorage.getItem("vendora_access");
    fetch(`${BASE_URL}/api/settings/webhook`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json()).then(data => { if (Array.isArray(data)) setWebhooks(data); })
      .catch(() => {});
  };

  useEffect(() => { fetchWebhooks(); }, []);

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("vendora_access");
    const res = await fetch(`${BASE_URL}/api/settings/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ url: webhookForm.url, secret: webhookForm.secret || undefined, events: webhookForm.events }),
    });
    if (res.ok) {
      setWebhookOpen(false);
      setWebhookForm({ url: "", secret: "", events: [] });
      fetchWebhooks();
    }
  };

  const handleDeleteWebhook = async (id: number) => {
    if (!confirm("Delete this webhook?")) return;
    const token = localStorage.getItem("vendora_access");
    await fetch(`${BASE_URL}/api/settings/webhook/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    fetchWebhooks();
  };

  const handleToggleWebhook = async (id: number, enabled: boolean) => {
    const token = localStorage.getItem("vendora_access");
    await fetch(`${BASE_URL}/api/settings/webhook/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ isEnabled: enabled }),
    });
    fetchWebhooks();
  };

  const handleTestWebhook = async (id: number, url: string) => {
    setWebhookTesting(id);
    setWebhookTestResult(r => ({ ...r, [id]: { ok: false, msg: "" } }));
    const token = localStorage.getItem("vendora_access");
    try {
      const res = await fetch(`${BASE_URL}/api/settings/webhook/${id}/test`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setWebhookTestResult(r => ({ ...r, [id]: { ok: res.ok, msg: data.message ?? data.detail ?? "Unknown" } }));
    } catch {
      setWebhookTestResult(r => ({ ...r, [id]: { ok: false, msg: "Request failed" } }));
    }
    setWebhookTesting(null);
  };

  const handleTestMessaging = async (channel: "slack" | "teams") => {
    const url = channel === "slack" ? messagingForm.slackWebhookUrl : messagingForm.msTeamsWebhookUrl;
    if (!url) return;
    setMessagingTesting(channel);
    setMessagingTestResult(r => ({ ...r, [channel]: { ok: false, msg: "" } }));
    const token = localStorage.getItem("vendora_access");
    try {
      const res = await fetch(`${BASE_URL}/api/settings/messaging/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ channel, url }),
      });
      const data = await res.json();
      setMessagingTestResult(r => ({ ...r, [channel]: { ok: res.ok, msg: data.message ?? data.detail ?? "Unknown" } }));
    } catch {
      setMessagingTestResult(r => ({ ...r, [channel]: { ok: false, msg: "Request failed" } }));
    }
    setMessagingTesting(null);
  };

  const WEBHOOK_EVENTS = [
    { value: "portal_submission", label: "Portal Submission" },
    { value: "doc_expiry", label: "Document Expiry" },
    { value: "vendor_approved", label: "Vendor Approved" },
    { value: "vendor_rejected", label: "Vendor Rejected" },
    { value: "task_approved", label: "Task Approved" },
    { value: "task_rejected", label: "Task Rejected" },
  ];

  const toggleWebhookEvent = (val: string) => {
    setWebhookForm(f => ({
      ...f,
      events: f.events.includes(val) ? f.events.filter(e => e !== val) : [...f.events, val],
    }));
  };

  // Load roles
  const fetchRoles = () => {
    const token = localStorage.getItem("vendora_access");
    fetch(`${BASE_URL}/api/roles`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json()).then(data => { if (Array.isArray(data)) setRoles(data); })
      .catch(() => {});
  };

  useEffect(() => { fetchRoles(); }, []);

  // Load permissions when role selected
  useEffect(() => {
    if (!selectedRole) return;
    const token = localStorage.getItem("vendora_access");
    fetch(`${BASE_URL}/api/roles/${selectedRole.id}/permissions`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then((perms: any[]) => {
        const map: Record<string, boolean> = {};
        perms.forEach(p => { map[p.key] = p.canAccess; });
        setRolePerms(map);
      })
      .catch(() => {});
  }, [selectedRole]);

  const saveSection = async (data: any, tab: string) => {
    const clean: any = {};
    Object.entries(data).forEach(([k, v]) => { if (v !== "") clean[k] = v; });
    await updateSettings.mutateAsync({ data: clean });
    if (tab === "app") {
      applyBrandingColors(data.primaryColor, data.accentColor);
    }
    refetchSettings();
    setSavedTab(tab);
    setTimeout(() => setSavedTab(null), 2500);
  };

  const handleSaveSla = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSla) await updateSla.mutateAsync({ id: editingSla.id, data: slaForm });
    else await createSla.mutateAsync({ data: slaForm });
    setSlaOpen(false);
    refetchSla();
  };

  const openCreateSla = () => {
    setEditingSla(null);
    setSlaForm({ name: "", vendorResponseDays: 7, opsReviewDays: 3, legalReviewDays: 5, subtaskDays: 3, isDefault: false });
    setSlaOpen(true);
  };

  const openEditSla = (s: any) => {
    setEditingSla(s);
    setSlaForm({ name: s.name, vendorResponseDays: s.vendorResponseDays, opsReviewDays: s.opsReviewDays, legalReviewDays: s.legalReviewDays, subtaskDays: s.subtaskDays, isDefault: s.isDefault });
    setSlaOpen(true);
  };

  const handleTestSmtp = async () => {
    setSmtpTesting(true);
    setSmtpTestResult(null);
    const token = localStorage.getItem("vendora_access");
    try {
      const res = await fetch(`${BASE_URL}/api/settings/smtp/test`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setSmtpTestResult({ ok: res.ok, msg: data.message ?? data.detail ?? "Unknown result" });
    } catch {
      setSmtpTestResult({ ok: false, msg: "Request failed" });
    }
    setSmtpTesting(false);
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("vendora_access");
    const res = await fetch(`${BASE_URL}/api/roles`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: roleForm.name, displayName: roleForm.displayName, description: roleForm.description, permissions: [] }),
    });
    if (res.ok) { setRoleDialogOpen(false); fetchRoles(); }
  };

  const handleDeleteRole = async (id: number, name: string) => {
    if (!confirm(`Delete role "${name}"? Users with this role will keep their assignment.`)) return;
    const token = localStorage.getItem("vendora_access");
    await fetch(`${BASE_URL}/api/roles/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    if (selectedRole?.id === id) setSelectedRole(null);
    fetchRoles();
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    setPermSaving(true);
    const token = localStorage.getItem("vendora_access");
    const allowed = Object.entries(rolePerms).filter(([, v]) => v).map(([k]) => k);
    await fetch(`${BASE_URL}/api/roles/${selectedRole.id}/permissions`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ permissions: allowed }),
    });
    setPermSaving(false);
    setPermSaved(true);
    setTimeout(() => setPermSaved(false), 2500);
  };

  const slaList = (slaConfigs as any[]) ?? [];

  const SavedBanner = ({ tab }: { tab: string }) => savedTab === tab ? (
    <div className="flex items-center gap-2 text-emerald-400 text-sm font-medium animate-in fade-in">
      <CheckCircle2 className="w-4 h-4" /> Saved
    </div>
  ) : null;

  const Toggle = ({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) => (
    <label className="relative inline-flex items-center cursor-pointer">
      <input type="checkbox" className="sr-only peer" checked={checked} onChange={e => onChange(e.target.checked)} />
      <div className="w-10 h-5 bg-border rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary" />
    </label>
  );

  return (
    <Layout>
      <PageHeader title="Settings" subtitle="Application configuration and integrations" />

      <div className="p-6">
        <Tabs defaultValue="app">
          <TabsList className="text-xs h-8 flex-wrap">
            <TabsTrigger value="app" className="gap-1.5"><Palette className="w-3.5 h-3.5" />Branding</TabsTrigger>
            <TabsTrigger value="system" className="gap-1.5"><Wrench className="w-3.5 h-3.5" />System</TabsTrigger>
            <TabsTrigger value="login" className="gap-1.5"><Shield className="w-3.5 h-3.5" />Login & SSO</TabsTrigger>
            <TabsTrigger value="landing" className="gap-1.5"><Quote className="w-3.5 h-3.5" />Landing Page</TabsTrigger>
            <TabsTrigger value="reports" className="gap-1.5"><BarChart3 className="w-3.5 h-3.5" />Reports UI</TabsTrigger>
            <TabsTrigger value="powerbi" className="gap-1.5"><BarChart3 className="w-3.5 h-3.5" />Power BI</TabsTrigger>
            <TabsTrigger value="email" className="gap-1.5"><Mail className="w-3.5 h-3.5" />Email</TabsTrigger>
            <TabsTrigger value="roles" className="gap-1.5"><ShieldCheck className="w-3.5 h-3.5" />Roles ({roles.length})</TabsTrigger>
            <TabsTrigger value="messaging" className="gap-1.5"><Send className="w-3.5 h-3.5" />Messaging</TabsTrigger>
            <TabsTrigger value="webhooks" className="gap-1.5"><Webhook className="w-3.5 h-3.5" />Webhooks</TabsTrigger>
            <TabsTrigger value="sla" className="gap-1.5"><Lock className="w-3.5 h-3.5" />SLA ({slaList.length})</TabsTrigger>
          </TabsList>

          {/* ─── BRANDING ─── */}
          <TabsContent value="app" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-sm">App Branding</CardTitle><SavedBanner tab="app" /></div></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5"><Label className="text-xs">App Name</Label><Input value={appForm.appName ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, appName: e.target.value }))} /></div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Logo</Label>
                  <div className="flex items-center gap-2">
                    <label className={`flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer transition-colors flex-1 ${appForm.logoUrl ? "border-primary/40 bg-primary/[0.06] hover:bg-primary/[0.10]" : "border-border hover:bg-muted/20"}`}>
                      <ImageIcon className={`w-4 h-4 shrink-0 ${appForm.logoUrl ? "text-primary" : "text-muted-foreground"}`} />
                      <span className="text-sm text-muted-foreground flex-1 truncate">
                        {appForm.logoUrl ? "Change logo image…" : "Upload logo image…"}
                      </span>
                      <Upload className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => setAppForm((f: any) => ({ ...f, logoUrl: reader.result as string }));
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    {appForm.logoUrl && (
                      <img
                        src={appForm.logoUrl}
                        alt="logo preview"
                        className="h-10 w-10 object-contain rounded-lg border border-border bg-muted/20 p-1 shrink-0"
                        onError={(e: any) => e.target.style.display = "none"}
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">Or paste a URL directly:</p>
                  <Input
                    value={appForm.logoUrl?.startsWith("data:") ? "" : (appForm.logoUrl ?? "")}
                    onChange={e => setAppForm((f: any) => ({ ...f, logoUrl: e.target.value }))}
                    placeholder="https://example.com/logo.png"
                    className="text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {([["primaryColor", "Primary Color", "#6366f1"], ["accentColor", "Accent Color", "#06b6d4"]] as const).map(([k, label, def]) => (
                    <div key={k} className="space-y-1.5">
                      <Label className="text-xs">{label}</Label>
                      <div className="flex gap-2">
                        <input type="color" value={appForm[k] ?? def} onChange={e => setAppForm((f: any) => ({ ...f, [k]: e.target.value }))} className="w-9 h-9 border border-border rounded cursor-pointer p-0.5" />
                        <Input value={appForm[k] ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, [k]: e.target.value }))} className="font-mono text-xs" />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5"><Label className="text-xs">Theme</Label>
                  <select value={appForm.theme ?? "light"} onChange={e => setAppForm((f: any) => ({ ...f, theme: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                    <option value="light">Light</option><option value="dark">Dark</option>
                  </select>
                </div>
                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(appForm, "app")}>{updateSettings.isPending ? "Saving..." : "Save Branding"}</Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="reports" className="mt-4 max-w-2xl">
            <Card className="border-border">
              <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-sm">Reports UI</CardTitle><SavedBanner tab="reports" /></div></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">Publish or hide reports sections without code changes.</p>
                {[
                  ["reportsChartsPublished", "Show analytics charts on Reports"],
                  ["reportsVendorsTrendPublished", "Show vendor onboarding trend chart"],
                  ["reportsTasksTrendPublished", "Show task activity chart"],
                  ["reportsVendorStatusPublished", "Show vendor status donut"],
                  ["reportsTaskStatusPublished", "Show task status chart"],
                  ["reportsTaskPriorityPublished", "Show task priority chart"],
                  ["reportsExportsPublished", "Show export buttons"],
                ].map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between py-2 border-b border-border last:border-b-0">
                    <div>
                      <p className="text-sm font-medium">{label}</p>
                      <p className="text-xs text-muted-foreground">Control visibility from the Settings section.</p>
                    </div>
                    <Toggle checked={reportUiForm[key] ?? true} onChange={v => setReportUiForm((f: any) => ({ ...f, [key]: v }))} />
                  </div>
                ))}
                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(reportUiForm, "reports")}>{updateSettings.isPending ? "Saving..." : "Save Reports UI"}</Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── SYSTEM ─── */}
          <TabsContent value="system" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-sm">System Settings</CardTitle><SavedBanner tab="system" /></div></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5"><Label className="text-xs">Support Email</Label><Input type="email" value={appForm.supportEmail ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, supportEmail: e.target.value }))} placeholder="support@company.com" /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5"><Label className="text-xs">Max File Upload (MB)</Label><Input type="number" value={(settings as any)?.maxFileUploadMb ?? 10} onChange={e => setAppForm((f: any) => ({ ...f, maxFileUploadMb: parseInt(e.target.value) }))} min={1} max={200} /></div>
                  <div className="space-y-1.5"><Label className="text-xs">Session Timeout (min)</Label><Input type="number" value={(settings as any)?.sessionTimeoutMinutes ?? 60} onChange={e => setAppForm((f: any) => ({ ...f, sessionTimeoutMinutes: parseInt(e.target.value) }))} min={5} /></div>
                </div>
                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection({ supportEmail: appForm.supportEmail, maxFileUploadMb: appForm.maxFileUploadMb, sessionTimeoutMinutes: appForm.sessionTimeoutMinutes }, "system")}>{updateSettings.isPending ? "Saving..." : "Save System Settings"}</Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── LOGIN & SSO ─── */}
          <TabsContent value="login" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-sm">Login & SSO</CardTitle><SavedBanner tab="login" /></div></CardHeader>
              <CardContent className="space-y-4">
                <div className="p-3 bg-muted/30 rounded-lg">
                  <p className="text-xs font-medium mb-3">Login Mode</p>
                  <div className="grid grid-cols-3 gap-2">
                    {[{ value: "password", label: "Password Only", desc: "Standard email/password login" }, { value: "sso", label: "SSO Only", desc: "Redirect to identity provider" }, { value: "both", label: "Both", desc: "Users choose their method" }].map(({ value, label, desc }) => (
                      <button key={value} type="button" onClick={() => setSsoForm((f: any) => ({ ...f, loginMode: value }))}
                        className={cn("p-3 rounded-lg border text-left transition-all", ssoForm.loginMode === value ? "border-primary bg-primary/5 text-foreground" : "border-border text-muted-foreground hover:border-primary/50")}>
                        <p className="text-xs font-semibold">{label}</p><p className="text-[10px] mt-0.5 leading-tight">{desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between py-2">
                  <div><p className="text-sm font-medium">Enable SSO</p><p className="text-xs text-muted-foreground">Activate SSO authentication</p></div>
                  <Toggle checked={ssoForm.ssoEnabled ?? false} onChange={v => setSsoForm((f: any) => ({ ...f, ssoEnabled: v }))} />
                </div>
                {(ssoForm.ssoEnabled || ssoForm.loginMode !== "password") && (
                  <div className="space-y-3 pt-2 border-t border-border">
                    <div className="space-y-1.5"><Label className="text-xs">SSO Provider</Label>
                      <select value={ssoForm.ssoProvider ?? "google"} onChange={e => setSsoForm((f: any) => ({ ...f, ssoProvider: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                        <option value="google">Google Workspace</option><option value="microsoft">Microsoft Azure AD / Entra</option>
                        <option value="okta">Okta</option><option value="saml">SAML 2.0</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5"><Label className="text-xs">Client ID</Label><Input value={ssoForm.ssoClientId ?? ""} onChange={e => setSsoForm((f: any) => ({ ...f, ssoClientId: e.target.value }))} placeholder="your-client-id" /></div>
                      <div className="space-y-1.5"><Label className="text-xs">Client Secret</Label><Input type="password" value={ssoForm.ssoClientSecret ?? ""} onChange={e => setSsoForm((f: any) => ({ ...f, ssoClientSecret: e.target.value }))} placeholder="••••••••" /></div>
                    </div>
                    <div className="space-y-1.5"><Label className="text-xs">Authorization / Metadata URL</Label><Input value={ssoForm.ssoMetadataUrl ?? ""} onChange={e => setSsoForm((f: any) => ({ ...f, ssoMetadataUrl: e.target.value }))} placeholder="https://..." /></div>
                    <div className="space-y-1.5"><Label className="text-xs">Redirect / Callback URL</Label><Input value={ssoForm.ssoRedirectUrl ?? ""} onChange={e => setSsoForm((f: any) => ({ ...f, ssoRedirectUrl: e.target.value }))} placeholder="https://app.company.com/auth/callback" /></div>
                  </div>
                )}
                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(ssoForm, "login")}>{updateSettings.isPending ? "Saving..." : "Save Login Settings"}</Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── LANDING PAGE ─── */}
          <TabsContent value="landing" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-sm">Landing Page Testimonial</CardTitle><SavedBanner tab="landing" /></div></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">This quote appears on the left panel of the login screen.</p>
                <div className="space-y-1.5"><Label className="text-xs">Quote Text</Label>
                  <textarea value={quoteForm.landingQuoteText ?? ""} onChange={e => setQuoteForm((f: any) => ({ ...f, landingQuoteText: e.target.value }))} rows={3} className="w-full border border-border rounded px-3 py-2 text-sm bg-background resize-none focus:ring-1 focus:ring-primary focus:outline-none" placeholder="The platform that transformed how we manage vendors..." />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label className="text-xs">Author Name</Label><Input value={quoteForm.landingQuoteAuthor ?? ""} onChange={e => setQuoteForm((f: any) => ({ ...f, landingQuoteAuthor: e.target.value }))} placeholder="Rahul Mehta" /></div>
                  <div className="space-y-1.5"><Label className="text-xs">Author Title</Label><Input value={quoteForm.landingQuoteAuthorTitle ?? ""} onChange={e => setQuoteForm((f: any) => ({ ...f, landingQuoteAuthorTitle: e.target.value }))} placeholder="VP Procurement, Infosys" /></div>
                </div>
                {(quoteForm.landingQuoteText || quoteForm.landingQuoteAuthor) && (
                  <div className="p-4 bg-sidebar/40 rounded-lg border border-border">
                    <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Preview</p>
                    <blockquote className="text-sm font-light leading-relaxed text-foreground/80 italic mb-3">"{quoteForm.landingQuoteText}"</blockquote>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">
                        {(quoteForm.landingQuoteAuthor ?? "").split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                      </div>
                      <div><p className="text-xs font-semibold">{quoteForm.landingQuoteAuthor}</p><p className="text-[10px] text-muted-foreground">{quoteForm.landingQuoteAuthorTitle}</p></div>
                    </div>
                  </div>
                )}
                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(quoteForm, "landing")}>{updateSettings.isPending ? "Saving..." : "Save Quote"}</Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── POWER BI ─── */}
          <TabsContent value="powerbi" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-sm">Power BI Reporting</CardTitle><SavedBanner tab="powerbi" /></div></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between py-2">
                  <div><p className="text-sm font-medium">Enable Power BI</p><p className="text-xs text-muted-foreground">Show the Power BI tab in Reports</p></div>
                  <Toggle checked={powerbiForm.powerbiEnabled ?? false} onChange={v => setPowerbiForm((f: any) => ({ ...f, powerbiEnabled: v }))} />
                </div>
                {powerbiForm.powerbiEnabled && (
                  <div className="space-y-3 pt-2 border-t border-border">
                    <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg"><p className="text-xs text-amber-400 font-medium">Power BI Embedded Setup</p><p className="text-[10px] text-amber-400/70 mt-1">Get your embed URL from Power BI Service → Report → File → Embed.</p></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5"><Label className="text-xs">Workspace ID</Label><Input value={powerbiForm.powerbiWorkspaceId ?? ""} onChange={e => setPowerbiForm((f: any) => ({ ...f, powerbiWorkspaceId: e.target.value }))} placeholder="xxxxxxxx-xxxx" className="font-mono text-xs" /></div>
                      <div className="space-y-1.5"><Label className="text-xs">Report ID</Label><Input value={powerbiForm.powerbiReportId ?? ""} onChange={e => setPowerbiForm((f: any) => ({ ...f, powerbiReportId: e.target.value }))} placeholder="xxxxxxxx-xxxx" className="font-mono text-xs" /></div>
                    </div>
                    <div className="space-y-1.5"><Label className="text-xs">Embed URL</Label><Input value={powerbiForm.powerbiEmbedUrl ?? ""} onChange={e => setPowerbiForm((f: any) => ({ ...f, powerbiEmbedUrl: e.target.value }))} placeholder="https://app.powerbi.com/reportEmbed?reportId=..." /></div>
                    <div className="space-y-1.5"><Label className="text-xs">Access Token (optional)</Label><Input type="password" value={powerbiForm.powerbiAccessToken ?? ""} onChange={e => setPowerbiForm((f: any) => ({ ...f, powerbiAccessToken: e.target.value }))} placeholder="eyJ0eX..." /></div>
                  </div>
                )}
                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(powerbiForm, "powerbi")}>{updateSettings.isPending ? "Saving..." : "Save Power BI Settings"}</Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── EMAIL / SMTP ─── */}
          <TabsContent value="email" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-sm">Email / SMTP</CardTitle><SavedBanner tab="email" /></div></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between py-2">
                  <div><p className="text-sm font-medium">Enable Email Sending</p><p className="text-xs text-muted-foreground">Send invite emails and scheduled reports</p></div>
                  <Toggle checked={smtpForm.smtpEnabled ?? false} onChange={v => setSmtpForm((f: any) => ({ ...f, smtpEnabled: v }))} />
                </div>

                <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                  <p className="text-xs text-blue-400 font-medium">Common SMTP Providers</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 mt-1.5 text-[10px] text-blue-400/70">
                    <span>Gmail: smtp.gmail.com : 587</span>
                    <span>Outlook: smtp.office365.com : 587</span>
                    <span>SendGrid: smtp.sendgrid.net : 587</span>
                    <span>Amazon SES: email-smtp.*.amazonaws.com</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2 space-y-1.5"><Label className="text-xs">SMTP Host</Label><Input value={smtpForm.smtpHost ?? ""} onChange={e => setSmtpForm((f: any) => ({ ...f, smtpHost: e.target.value }))} placeholder="smtp.gmail.com" /></div>
                  <div className="space-y-1.5"><Label className="text-xs">Port</Label><Input type="number" value={smtpForm.smtpPort ?? 587} onChange={e => setSmtpForm((f: any) => ({ ...f, smtpPort: parseInt(e.target.value) }))} /></div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label className="text-xs">Username / Email</Label><Input value={smtpForm.smtpUsername ?? ""} onChange={e => setSmtpForm((f: any) => ({ ...f, smtpUsername: e.target.value }))} placeholder="your@gmail.com" /></div>
                  <div className="space-y-1.5"><Label className="text-xs">Password / App Password</Label><Input type="password" value={smtpForm.smtpPassword ?? ""} onChange={e => setSmtpForm((f: any) => ({ ...f, smtpPassword: e.target.value }))} placeholder="••••••••" /></div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label className="text-xs">From Email</Label><Input type="email" value={smtpForm.smtpFromEmail ?? ""} onChange={e => setSmtpForm((f: any) => ({ ...f, smtpFromEmail: e.target.value }))} placeholder="noreply@company.com" /></div>
                  <div className="space-y-1.5"><Label className="text-xs">From Name</Label><Input value={smtpForm.smtpFromName ?? ""} onChange={e => setSmtpForm((f: any) => ({ ...f, smtpFromName: e.target.value }))} placeholder="VendoraFlow" /></div>
                </div>

                <div className="flex items-center justify-between py-1">
                  <div><p className="text-sm font-medium">Use TLS / STARTTLS</p><p className="text-xs text-muted-foreground">Recommended for most providers on port 587</p></div>
                  <Toggle checked={smtpForm.smtpUseTls ?? true} onChange={v => setSmtpForm((f: any) => ({ ...f, smtpUseTls: v }))} />
                </div>

                {smtpTestResult && (
                  <div className={cn("flex items-start gap-2 p-3 rounded-lg text-sm", smtpTestResult.ok ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400" : "bg-rose-500/10 border border-rose-500/20 text-rose-400")}>
                    {smtpTestResult.ok ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
                    <span>{smtpTestResult.msg}</span>
                  </div>
                )}

                <div className="flex gap-2 flex-wrap">
                  <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(smtpForm, "email")}>{updateSettings.isPending ? "Saving..." : "Save Email Settings"}</Button>
                  <Button size="sm" variant="outline" disabled={smtpTesting || !smtpForm.smtpHost} className="gap-1.5" onClick={handleTestSmtp}>
                    {smtpTesting ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" />Testing...</> : <><Send className="w-3.5 h-3.5" />Send Test Email</>}
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground">Test email will be sent to your admin account email. Save settings first.</p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── ROLES & PERMISSIONS ─── */}
          <TabsContent value="roles" className="mt-4">
            <div className="grid grid-cols-5 gap-4">
              {/* Role list */}
              <div className="col-span-2 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Roles</p>
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => { setRoleForm({ name: "", displayName: "", description: "" }); setRoleDialogOpen(true); }}>
                    <Plus className="w-3 h-3" /> New Role
                  </Button>
                </div>
                <div className="border border-border rounded-lg overflow-hidden divide-y divide-border">
                  {roles.length === 0 ? (
                    <div className="p-6 text-center text-xs text-muted-foreground">No roles</div>
                  ) : roles.map(r => (
                    <div key={r.id}
                      onClick={() => setSelectedRole(r)}
                      className={cn("flex items-start justify-between px-3 py-2.5 cursor-pointer hover:bg-muted/30 group transition-colors", selectedRole?.id === r.id ? "bg-primary/5 border-l-2 border-l-primary" : "border-l-2 border-l-transparent")}>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium truncate">{r.displayName}</p>
                          {r.isSystem && <span className="text-[9px] text-violet-400 bg-violet-500/15 border border-violet-500/25 px-1 rounded">system</span>}
                        </div>
                        <p className="text-[10px] text-muted-foreground font-mono">{r.name}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{r.permissions?.length ?? 0} permissions</p>
                      </div>
                      {!r.isSystem && (
                        <button onClick={e => { e.stopPropagation(); handleDeleteRole(r.id, r.displayName); }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive transition-opacity">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Permission editor */}
              <div className="col-span-3">
                {selectedRole ? (
                  <div className="border border-border rounded-lg overflow-hidden">
                    <div className="px-4 py-3 bg-muted/20 border-b border-border flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">{selectedRole.displayName}</p>
                        <p className="text-xs text-muted-foreground">Toggle which sections this role can access</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {permSaved && <span className="text-xs text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Saved</span>}
                        <Button size="sm" disabled={permSaving} className="h-7 text-xs gap-1" onClick={handleSavePermissions}>
                          {permSaving ? <><RefreshCw className="w-3 h-3 animate-spin" />Saving...</> : "Save Permissions"}
                        </Button>
                      </div>
                    </div>
                    <div className="divide-y divide-border">
                      {ALL_PERMISSIONS.map(perm => (
                        <div key={perm.key} className="flex items-center justify-between px-4 py-3 hover:bg-muted/20">
                          <div>
                            <p className="text-sm font-medium">{perm.label}</p>
                            <p className="text-xs text-muted-foreground">{perm.desc}</p>
                          </div>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" className="sr-only peer"
                              checked={rolePerms[perm.key] ?? false}
                              onChange={e => setRolePerms(p => ({ ...p, [perm.key]: e.target.checked }))}
                            />
                            <div className="w-9 h-5 bg-border rounded-full peer peer-checked:after:translate-x-4 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary" />
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center h-64 text-muted-foreground">
                    <ShieldCheck className="w-10 h-10 opacity-30 mb-2" />
                    <p className="text-sm font-medium">Select a role</p>
                    <p className="text-xs mt-1">Choose a role from the left to edit its permissions</p>
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          {/* ─── MESSAGING ─── */}
          <TabsContent value="messaging" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Messaging Integrations</CardTitle>
                  <SavedBanner tab="messaging" />
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Connect Slack and/or Microsoft Teams to receive real-time alerts on portal submissions and document expirations.
                </p>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Slack */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded bg-[#4A154B] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" className="w-3 h-3 fill-white"><path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z"/></svg>
                    </div>
                    <p className="text-sm font-semibold">Slack</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Incoming Webhook URL</Label>
                    <Input
                      value={messagingForm.slackWebhookUrl}
                      onChange={e => setMessagingForm(f => ({ ...f, slackWebhookUrl: e.target.value }))}
                      placeholder="https://hooks.slack.com/services/T.../B.../..."
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Create an Incoming Webhook in your Slack App settings. Alerts for portal submissions and document expirations will be posted to the linked channel.
                    </p>
                  </div>
                  {messagingTestResult["slack"]?.msg && (
                    <div className={cn("flex items-center gap-2 text-xs p-2 rounded", messagingTestResult["slack"].ok ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400")}>
                      {messagingTestResult["slack"].ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                      {messagingTestResult["slack"].msg}
                    </div>
                  )}
                  <Button
                    size="sm" variant="outline"
                    className="gap-1.5"
                    disabled={!messagingForm.slackWebhookUrl || messagingTesting === "slack"}
                    onClick={() => handleTestMessaging("slack")}
                  >
                    {messagingTesting === "slack" ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" />Sending...</> : <><Send className="w-3.5 h-3.5" />Send Test Message</>}
                  </Button>
                </div>

                <div className="border-t border-border" />

                {/* Microsoft Teams */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded bg-[#4B53BC] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" className="w-3 h-3 fill-white"><path d="M20.625 6.6h-2.438v9.075c0 1.613-1.313 2.925-2.937 2.925H9.037A3.375 3.375 0 0 0 12.375 21H20.625A2.378 2.378 0 0 0 23 18.638V8.962A2.378 2.378 0 0 0 20.625 6.6zM14.963 3H6.787A2.288 2.288 0 0 0 4.5 5.288v8.175c0 1.238.988 2.25 2.288 2.25h8.175A2.288 2.288 0 0 0 17.25 13.463V5.288A2.288 2.288 0 0 0 14.963 3zm-2.588 7.875H10.5v4.5H9V10.875H7.125V9.375h6.25v1.5z"/></svg>
                    </div>
                    <p className="text-sm font-semibold">Microsoft Teams</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Incoming Webhook URL</Label>
                    <Input
                      value={messagingForm.msTeamsWebhookUrl}
                      onChange={e => setMessagingForm(f => ({ ...f, msTeamsWebhookUrl: e.target.value }))}
                      placeholder="https://your-org.webhook.office.com/webhookb2/..."
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Add an Incoming Webhook connector to your Teams channel. Alerts for portal submissions and document expirations will be posted there.
                    </p>
                  </div>
                  {messagingTestResult["teams"]?.msg && (
                    <div className={cn("flex items-center gap-2 text-xs p-2 rounded", messagingTestResult["teams"].ok ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400")}>
                      {messagingTestResult["teams"].ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                      {messagingTestResult["teams"].msg}
                    </div>
                  )}
                  <Button
                    size="sm" variant="outline"
                    className="gap-1.5"
                    disabled={!messagingForm.msTeamsWebhookUrl || messagingTesting === "teams"}
                    onClick={() => handleTestMessaging("teams")}
                  >
                    {messagingTesting === "teams" ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" />Sending...</> : <><Send className="w-3.5 h-3.5" />Send Test Message</>}
                  </Button>
                </div>

                <div className="border-t border-border pt-4">
                  <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(messagingForm, "messaging")}>
                    {updateSettings.isPending ? "Saving..." : "Save Messaging Settings"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── WEBHOOKS ─── */}
          <TabsContent value="webhooks" className="mt-4 max-w-2xl">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2"><Webhook className="w-4 h-4 text-primary" /><CardTitle className="text-sm">Webhook Endpoints</CardTitle></div>
                  <Button size="sm" className="gap-1.5" onClick={() => setWebhookOpen(true)}><Plus className="w-3.5 h-3.5" />Add Webhook</Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">VendoraFlow will POST a JSON payload to your endpoint on the selected events. Optionally sign requests with HMAC-SHA256.</p>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {webhooks.length === 0 ? (
                  <div className="border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center py-10 text-muted-foreground">
                    <Webhook className="w-8 h-8 opacity-30 mb-2" />
                    <p className="text-sm font-medium">No webhooks configured</p>
                    <p className="text-xs mt-1">Add an endpoint to start receiving real-time events</p>
                  </div>
                ) : webhooks.map((wh: any) => (
                  <div key={wh.id} className="border border-border rounded-lg p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={cn("inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-medium", wh.isEnabled ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25" : "bg-rose-500/10 text-rose-400 border border-rose-500/25")}>
                            {wh.isEnabled ? "Active" : "Disabled"}
                          </span>
                          <code className="text-xs text-muted-foreground font-mono truncate">{wh.url}</code>
                        </div>
                        {wh.events?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {wh.events.map((ev: string) => (
                              <span key={ev} className="text-[10px] bg-primary/10 text-primary border border-primary/20 px-1.5 py-0.5 rounded">{ev.replace(/_/g, " ")}</span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" className="sr-only peer" checked={wh.isEnabled} onChange={e => handleToggleWebhook(wh.id, e.target.checked)} />
                          <div className="w-8 h-4 bg-border rounded-full peer peer-checked:after:translate-x-4 after:content-[''] after:absolute after:top-0 after:left-0 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary" />
                        </label>
                        <button onClick={() => handleTestWebhook(wh.id, wh.url)} disabled={webhookTesting === wh.id} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-50">
                          {webhookTesting === wh.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        </button>
                        <button onClick={() => handleDeleteWebhook(wh.id)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {webhookTestResult[wh.id]?.msg && (
                      <div className={cn("flex items-center gap-2 text-xs p-2 rounded", webhookTestResult[wh.id].ok ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400")}>
                        {webhookTestResult[wh.id].ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                        {webhookTestResult[wh.id].msg}
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="mt-4 p-4 bg-muted/20 border border-border rounded-lg max-w-2xl">
              <p className="text-xs font-semibold text-muted-foreground mb-2">Sample payload structure</p>
              <pre className="text-[11px] text-muted-foreground font-mono whitespace-pre-wrap">{`{
  "event": "portal_submission",
  "timestamp": "2025-01-15T12:34:56Z",
  "data": {
    "vendorId": 42,
    "vendorName": "TechCorp Solutions",
    "contactPerson": "Rajesh Kumar",
    "email": "rajesh@techcorp.com"
  }
}`}</pre>
            </div>
          </TabsContent>

          {/* ─── SLA ─── */}
          <TabsContent value="sla" className="mt-4">
            <div className="space-y-3 max-w-2xl">
              <div className="flex justify-end">
                <Button size="sm" onClick={openCreateSla} className="gap-1.5"><Plus className="w-3.5 h-3.5" /> New SLA Config</Button>
              </div>
              {slaList.length === 0 ? (
                <div className="border border-border rounded-lg p-8 text-center text-sm text-muted-foreground">No SLA configs</div>
              ) : (
                <div className="border border-border rounded-lg divide-y divide-border overflow-hidden">
                  {slaList.map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between px-4 py-3 hover:bg-muted/20 group">
                      <div>
                        <div className="flex items-center gap-2"><p className="text-sm font-medium">{s.name}</p>{s.isDefault && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}</div>
                        <p className="text-xs text-muted-foreground mt-0.5">Vendor {s.vendorResponseDays}d · Ops {s.opsReviewDays}d · Legal {s.legalReviewDays}d · Subtask {s.subtaskDays}d</p>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEditSla(s)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => { if (confirm("Delete this SLA config?")) deleteSla.mutateAsync({ id: s.id }).then(() => refetchSla()); }} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* SLA Dialog */}
      <Dialog open={slaOpen} onOpenChange={setSlaOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingSla ? "Edit SLA Config" : "New SLA Config"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSaveSla} className="space-y-3">
            <div className="space-y-1.5"><Label className="text-xs">Config Name *</Label><Input value={slaForm.name} onChange={e => setSlaForm((f: any) => ({ ...f, name: e.target.value }))} required /></div>
            <div className="grid grid-cols-2 gap-3">
              {[["vendorResponseDays", "Vendor Response (days)"], ["opsReviewDays", "Ops Review (days)"], ["legalReviewDays", "Legal Review (days)"], ["subtaskDays", "Subtask (days)"]].map(([k, label]) => (
                <div key={k} className="space-y-1.5"><Label className="text-xs">{label}</Label><Input type="number" value={slaForm[k]} onChange={e => setSlaForm((f: any) => ({ ...f, [k]: parseInt(e.target.value) }))} min={1} /></div>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={slaForm.isDefault} onChange={e => setSlaForm((f: any) => ({ ...f, isDefault: e.target.checked }))} className="w-3.5 h-3.5" />Set as default</label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSlaOpen(false)}>Cancel</Button>
              <Button type="submit">{editingSla ? "Update" : "Create"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Webhook Dialog */}
      <Dialog open={webhookOpen} onOpenChange={setWebhookOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Webhook className="w-4 h-4 text-primary" />Add Webhook Endpoint</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateWebhook} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Endpoint URL *</Label>
              <Input value={webhookForm.url} onChange={e => setWebhookForm(f => ({ ...f, url: e.target.value }))} placeholder="https://your-app.com/webhook" required type="url" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Secret (optional)</Label>
              <Input value={webhookForm.secret} onChange={e => setWebhookForm(f => ({ ...f, secret: e.target.value }))} placeholder="Used to sign requests with HMAC-SHA256" />
              <p className="text-[10px] text-muted-foreground">We'll set <code className="font-mono">X-Vendora-Signature: sha256=...</code> on each request.</p>
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Events to subscribe</Label>
              <div className="grid grid-cols-2 gap-2">
                {WEBHOOK_EVENTS.map(ev => (
                  <label key={ev.value} className="flex items-center gap-2 cursor-pointer group">
                    <input type="checkbox" className="w-3.5 h-3.5 accent-primary"
                      checked={webhookForm.events.includes(ev.value)}
                      onChange={() => toggleWebhookEvent(ev.value)} />
                    <span className="text-xs">{ev.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setWebhookOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={!webhookForm.url || webhookForm.events.length === 0}>Create Webhook</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Role Dialog */}
      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Key className="w-4 h-4 text-primary" />Create New Role</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateRole} className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Role Slug (unique identifier) *</Label>
              <Input value={roleForm.name} onChange={e => setRoleForm(f => ({ ...f, name: e.target.value.toLowerCase().replace(/\s+/g, "_") }))} placeholder="procurement_lead" required />
              <p className="text-[10px] text-muted-foreground">Only lowercase letters, numbers, underscores. Cannot be changed later.</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Display Name *</Label>
              <Input value={roleForm.displayName} onChange={e => setRoleForm(f => ({ ...f, displayName: e.target.value }))} placeholder="Procurement Lead" required />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description</Label>
              <Input value={roleForm.description} onChange={e => setRoleForm(f => ({ ...f, description: e.target.value }))} placeholder="Manages vendor procurement" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRoleDialogOpen(false)}>Cancel</Button>
              <Button type="submit">Create Role</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
