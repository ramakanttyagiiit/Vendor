import { useState, useEffect } from "react";
import { Layout, PageHeader } from "@/components/layout";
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
  BarChart3, Palette, Wrench, Lock, CheckCircle2
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const [slaOpen, setSlaOpen] = useState(false);
  const [editingSla, setEditingSla] = useState<any>(null);
  const [appForm, setAppForm] = useState<any>({});
  const [ssoForm, setSsoForm] = useState<any>({});
  const [quoteForm, setQuoteForm] = useState<any>({});
  const [powerbiForm, setPowerbiForm] = useState<any>({});
  const [savedTab, setSavedTab] = useState<string | null>(null);
  const [slaForm, setSlaForm] = useState<any>({
    name: "", vendorResponseDays: 7, opsReviewDays: 3, legalReviewDays: 5, subtaskDays: 3, isDefault: false
  });

  const { data: settings, refetch: refetchSettings } = useGetSettings();
  const { data: slaConfigs, refetch: refetchSla } = useListSlaConfigs();
  const updateSettings = useUpdateSettings();
  const createSla = useCreateSlaConfig();
  const updateSla = useUpdateSlaConfig();
  const deleteSla = useDeleteSlaConfig();

  useEffect(() => {
    if (settings) {
      const s = settings as any;
      setAppForm({
        appName: s.appName, logoUrl: s.logoUrl ?? "",
        primaryColor: s.primaryColor, secondaryColor: s.secondaryColor,
        accentColor: s.accentColor, theme: s.theme,
        supportEmail: s.supportEmail ?? "",
        maxFileUploadMb: s.maxFileUploadMb,
        sessionTimeoutMinutes: s.sessionTimeoutMinutes,
      });
      setSsoForm({
        loginMode: s.loginMode ?? "password",
        ssoEnabled: s.ssoEnabled ?? false,
        ssoProvider: s.ssoProvider ?? "google",
        ssoClientId: s.ssoClientId ?? "",
        ssoClientSecret: "",
        ssoMetadataUrl: s.ssoMetadataUrl ?? "",
        ssoRedirectUrl: s.ssoRedirectUrl ?? "",
      });
      setQuoteForm({
        landingQuoteText: s.landingQuoteText ?? "",
        landingQuoteAuthor: s.landingQuoteAuthor ?? "",
        landingQuoteAuthorTitle: s.landingQuoteAuthorTitle ?? "",
      });
      setPowerbiForm({
        powerbiEnabled: s.powerbiEnabled ?? false,
        powerbiWorkspaceId: s.powerbiWorkspaceId ?? "",
        powerbiReportId: s.powerbiReportId ?? "",
        powerbiEmbedUrl: s.powerbiEmbedUrl ?? "",
        powerbiAccessToken: "",
      });
    }
  }, [settings]);

  const saveSection = async (data: any, tab: string) => {
    const clean: any = {};
    Object.entries(data).forEach(([k, v]) => { if (v !== "") clean[k] = v; });
    await updateSettings.mutateAsync({ data: clean });
    refetchSettings();
    setSavedTab(tab);
    setTimeout(() => setSavedTab(null), 2500);
  };

  const handleSaveSla = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSla) {
      await updateSla.mutateAsync({ id: editingSla.id, data: slaForm });
    } else {
      await createSla.mutateAsync({ data: slaForm });
    }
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
    setSlaForm({
      name: s.name, vendorResponseDays: s.vendorResponseDays, opsReviewDays: s.opsReviewDays,
      legalReviewDays: s.legalReviewDays, subtaskDays: s.subtaskDays, isDefault: s.isDefault,
    });
    setSlaOpen(true);
  };

  const slaList = (slaConfigs as any[]) ?? [];

  const SavedBanner = ({ tab }: { tab: string }) => savedTab === tab ? (
    <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium animate-in fade-in">
      <CheckCircle2 className="w-4 h-4" /> Saved successfully
    </div>
  ) : null;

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
            <TabsTrigger value="powerbi" className="gap-1.5"><BarChart3 className="w-3.5 h-3.5" />Power BI</TabsTrigger>
            <TabsTrigger value="sla" className="gap-1.5"><Lock className="w-3.5 h-3.5" />SLA ({slaList.length})</TabsTrigger>
          </TabsList>

          {/* ─── BRANDING ─── */}
          <TabsContent value="app" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">App Branding</CardTitle>
                  <SavedBanner tab="app" />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">App Name</Label>
                  <Input value={appForm.appName ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, appName: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Logo URL</Label>
                  <Input value={appForm.logoUrl ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, logoUrl: e.target.value }))} placeholder="https://..." />
                  {appForm.logoUrl && <img src={appForm.logoUrl} alt="logo preview" className="h-8 mt-1 object-contain" onError={(e: any) => e.target.style.display = "none"} />}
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
                <div className="space-y-1.5">
                  <Label className="text-xs">Theme</Label>
                  <select value={appForm.theme ?? "light"} onChange={e => setAppForm((f: any) => ({ ...f, theme: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>
                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(appForm, "app")}>
                  {updateSettings.isPending ? "Saving..." : "Save Branding"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── SYSTEM ─── */}
          <TabsContent value="system" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">System Settings</CardTitle>
                  <SavedBanner tab="system" />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Support Email</Label>
                  <Input type="email" value={appForm.supportEmail ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, supportEmail: e.target.value }))} placeholder="support@company.com" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Max File Upload (MB)</Label>
                    <Input type="number" value={appForm.maxFileUploadMb ?? 10} onChange={e => setAppForm((f: any) => ({ ...f, maxFileUploadMb: parseInt(e.target.value) }))} min={1} max={200} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Session Timeout (min)</Label>
                    <Input type="number" value={appForm.sessionTimeoutMinutes ?? 60} onChange={e => setAppForm((f: any) => ({ ...f, sessionTimeoutMinutes: parseInt(e.target.value) }))} min={5} />
                  </div>
                </div>
                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection({ supportEmail: appForm.supportEmail, maxFileUploadMb: appForm.maxFileUploadMb, sessionTimeoutMinutes: appForm.sessionTimeoutMinutes }, "system")}>
                  {updateSettings.isPending ? "Saving..." : "Save System Settings"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── LOGIN & SSO ─── */}
          <TabsContent value="login" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Login & SSO Configuration</CardTitle>
                  <SavedBanner tab="login" />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-3 bg-muted/30 rounded-lg">
                  <p className="text-xs font-medium mb-3">Login Mode</p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: "password", label: "Password Only", desc: "Standard email/password login" },
                      { value: "sso", label: "SSO Only", desc: "Redirect to identity provider" },
                      { value: "both", label: "Both", desc: "Users choose their method" },
                    ].map(({ value, label, desc }) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setSsoForm((f: any) => ({ ...f, loginMode: value }))}
                        className={cn(
                          "p-3 rounded-lg border text-left transition-all",
                          ssoForm.loginMode === value
                            ? "border-primary bg-primary/5 text-foreground"
                            : "border-border text-muted-foreground hover:border-primary/50"
                        )}
                      >
                        <p className="text-xs font-semibold">{label}</p>
                        <p className="text-[10px] mt-0.5 leading-tight">{desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium">Enable SSO</p>
                    <p className="text-xs text-muted-foreground">Activate SSO authentication for your users</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={ssoForm.ssoEnabled ?? false}
                      onChange={e => setSsoForm((f: any) => ({ ...f, ssoEnabled: e.target.checked }))}
                    />
                    <div className="w-10 h-5 bg-border peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary" />
                  </label>
                </div>

                {(ssoForm.ssoEnabled || ssoForm.loginMode !== "password") && (
                  <div className="space-y-3 pt-2 border-t border-border">
                    <div className="space-y-1.5">
                      <Label className="text-xs">SSO Provider</Label>
                      <select value={ssoForm.ssoProvider ?? "google"} onChange={e => setSsoForm((f: any) => ({ ...f, ssoProvider: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                        <option value="google">Google Workspace</option>
                        <option value="microsoft">Microsoft Azure AD / Entra</option>
                        <option value="okta">Okta</option>
                        <option value="saml">SAML 2.0</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Client ID / App ID</Label>
                        <Input value={ssoForm.ssoClientId ?? ""} onChange={e => setSsoForm((f: any) => ({ ...f, ssoClientId: e.target.value }))} placeholder="your-client-id" />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Client Secret</Label>
                        <Input type="password" value={ssoForm.ssoClientSecret ?? ""} onChange={e => setSsoForm((f: any) => ({ ...f, ssoClientSecret: e.target.value }))} placeholder="••••••••" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Provider Authorization URL / Metadata URL</Label>
                      <Input value={ssoForm.ssoMetadataUrl ?? ""} onChange={e => setSsoForm((f: any) => ({ ...f, ssoMetadataUrl: e.target.value }))} placeholder="https://accounts.google.com/o/oauth2/v2/auth" />
                      <p className="text-[10px] text-muted-foreground">
                        {ssoForm.ssoProvider === "google" && "e.g. https://accounts.google.com/o/oauth2/v2/auth"}
                        {ssoForm.ssoProvider === "microsoft" && "e.g. https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize"}
                        {ssoForm.ssoProvider === "okta" && "e.g. https://your-org.okta.com/oauth2/v1/authorize"}
                        {ssoForm.ssoProvider === "saml" && "SAML metadata URL from your IdP"}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Redirect / Callback URL</Label>
                      <Input value={ssoForm.ssoRedirectUrl ?? ""} onChange={e => setSsoForm((f: any) => ({ ...f, ssoRedirectUrl: e.target.value }))} placeholder="https://app.company.com/auth/callback" />
                      <p className="text-[10px] text-muted-foreground">Register this URL in your identity provider's allowed redirect URIs</p>
                    </div>
                  </div>
                )}

                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(ssoForm, "login")}>
                  {updateSettings.isPending ? "Saving..." : "Save Login Settings"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── LANDING PAGE ─── */}
          <TabsContent value="landing" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Landing Page Testimonial</CardTitle>
                  <SavedBanner tab="landing" />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">This quote appears on the left panel of the login screen.</p>

                <div className="space-y-1.5">
                  <Label className="text-xs">Quote Text *</Label>
                  <textarea
                    value={quoteForm.landingQuoteText ?? ""}
                    onChange={e => setQuoteForm((f: any) => ({ ...f, landingQuoteText: e.target.value }))}
                    rows={3}
                    className="w-full border border-border rounded px-3 py-2 text-sm bg-background resize-none focus:ring-1 focus:ring-primary focus:outline-none"
                    placeholder="The platform that transformed how we manage vendors..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Author Name</Label>
                    <Input value={quoteForm.landingQuoteAuthor ?? ""} onChange={e => setQuoteForm((f: any) => ({ ...f, landingQuoteAuthor: e.target.value }))} placeholder="Rahul Mehta" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Author Title</Label>
                    <Input value={quoteForm.landingQuoteAuthorTitle ?? ""} onChange={e => setQuoteForm((f: any) => ({ ...f, landingQuoteAuthorTitle: e.target.value }))} placeholder="VP Procurement, Infosys" />
                  </div>
                </div>

                {/* Preview */}
                {(quoteForm.landingQuoteText || quoteForm.landingQuoteAuthor) && (
                  <div className="p-4 bg-sidebar/40 rounded-lg border border-border">
                    <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Preview</p>
                    <blockquote className="text-sm font-light leading-relaxed text-foreground/80 italic mb-3">
                      "{quoteForm.landingQuoteText}"
                    </blockquote>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">
                        {(quoteForm.landingQuoteAuthor ?? "").split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-xs font-semibold">{quoteForm.landingQuoteAuthor}</p>
                        <p className="text-[10px] text-muted-foreground">{quoteForm.landingQuoteAuthorTitle}</p>
                      </div>
                    </div>
                  </div>
                )}

                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(quoteForm, "landing")}>
                  {updateSettings.isPending ? "Saving..." : "Save Quote"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── POWER BI ─── */}
          <TabsContent value="powerbi" className="mt-4 max-w-xl">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Power BI Reporting</CardTitle>
                  <SavedBanner tab="powerbi" />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium">Enable Power BI</p>
                    <p className="text-xs text-muted-foreground">Show the Power BI tab in the Reports section</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={powerbiForm.powerbiEnabled ?? false}
                      onChange={e => setPowerbiForm((f: any) => ({ ...f, powerbiEnabled: e.target.checked }))}
                    />
                    <div className="w-10 h-5 bg-border peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary" />
                  </label>
                </div>

                {powerbiForm.powerbiEnabled && (
                  <div className="space-y-3 pt-2 border-t border-border">
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                      <p className="text-xs text-amber-800 font-medium">Power BI Embedded Setup</p>
                      <p className="text-[10px] text-amber-700 mt-1">
                        Get your embed URL from: Power BI Service → Report → File → Embed → Publish to web or use Embed for your organization.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Workspace ID</Label>
                        <Input value={powerbiForm.powerbiWorkspaceId ?? ""} onChange={e => setPowerbiForm((f: any) => ({ ...f, powerbiWorkspaceId: e.target.value }))} placeholder="xxxxxxxx-xxxx-xxxx-xxxx" className="font-mono text-xs" />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Report ID</Label>
                        <Input value={powerbiForm.powerbiReportId ?? ""} onChange={e => setPowerbiForm((f: any) => ({ ...f, powerbiReportId: e.target.value }))} placeholder="xxxxxxxx-xxxx-xxxx-xxxx" className="font-mono text-xs" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Embed URL</Label>
                      <Input value={powerbiForm.powerbiEmbedUrl ?? ""} onChange={e => setPowerbiForm((f: any) => ({ ...f, powerbiEmbedUrl: e.target.value }))} placeholder="https://app.powerbi.com/reportEmbed?reportId=..." />
                      <p className="text-[10px] text-muted-foreground">
                        Use the "Publish to web" URL or the "Embed for your organization" URL
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Embed / Access Token (optional)</Label>
                      <Input type="password" value={powerbiForm.powerbiAccessToken ?? ""} onChange={e => setPowerbiForm((f: any) => ({ ...f, powerbiAccessToken: e.target.value }))} placeholder="eyJ0eX..." />
                      <p className="text-[10px] text-muted-foreground">Required for "Embed for your organization" mode. Leave blank for public embed URLs.</p>
                    </div>
                  </div>
                )}

                <Button size="sm" disabled={updateSettings.isPending} onClick={() => saveSection(powerbiForm, "powerbi")}>
                  {updateSettings.isPending ? "Saving..." : "Save Power BI Settings"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── SLA CONFIGS ─── */}
          <TabsContent value="sla" className="mt-4">
            <div className="space-y-3 max-w-2xl">
              <div className="flex justify-end">
                <Button size="sm" onClick={openCreateSla} className="gap-1.5">
                  <Plus className="w-3.5 h-3.5" /> New SLA Config
                </Button>
              </div>
              {slaList.length === 0 ? (
                <div className="border border-border rounded-lg p-8 text-center text-sm text-muted-foreground">No SLA configs</div>
              ) : (
                <div className="border border-border rounded-lg divide-y divide-border overflow-hidden">
                  {slaList.map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between px-4 py-3 hover:bg-muted/20 group">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium">{s.name}</p>
                          {s.isDefault && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Vendor {s.vendorResponseDays}d · Ops {s.opsReviewDays}d · Legal {s.legalReviewDays}d · Subtask {s.subtaskDays}d
                        </p>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEditSla(s)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => { if (confirm("Delete this SLA config?")) { deleteSla.mutateAsync({ id: s.id }).then(() => refetchSla()); } }}
                          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
            <div className="space-y-1.5">
              <Label className="text-xs">Config Name *</Label>
              <Input value={slaForm.name} onChange={e => setSlaForm((f: any) => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ["vendorResponseDays", "Vendor Response (days)"],
                ["opsReviewDays", "Ops Review (days)"],
                ["legalReviewDays", "Legal Review (days)"],
                ["subtaskDays", "Subtask (days)"],
              ].map(([k, label]) => (
                <div key={k} className="space-y-1.5">
                  <Label className="text-xs">{label}</Label>
                  <Input type="number" value={slaForm[k]} onChange={e => setSlaForm((f: any) => ({ ...f, [k]: parseInt(e.target.value) }))} min={1} />
                </div>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={slaForm.isDefault} onChange={e => setSlaForm((f: any) => ({ ...f, isDefault: e.target.checked }))} className="w-3.5 h-3.5" />
              Set as default
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSlaOpen(false)}>Cancel</Button>
              <Button type="submit">{editingSla ? "Update" : "Create"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
