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
import { Plus, Pencil, Trash2, Star } from "lucide-react";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const [slaOpen, setSlaOpen] = useState(false);
  const [editingSla, setEditingSla] = useState<any>(null);
  const [appForm, setAppForm] = useState<any>({});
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
      setAppForm({
        appName: settings.appName,
        logoUrl: settings.logoUrl ?? "",
        primaryColor: settings.primaryColor,
        secondaryColor: settings.secondaryColor,
        accentColor: settings.accentColor,
        theme: settings.theme,
        supportEmail: settings.supportEmail ?? "",
        maxFileUploadMb: settings.maxFileUploadMb,
        sessionTimeoutMinutes: settings.sessionTimeoutMinutes,
      });
    }
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const data: any = {};
    Object.entries(appForm).forEach(([k, v]) => { if (v !== "") data[k] = v; });
    await updateSettings.mutateAsync({ data });
    refetchSettings();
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

  const handleDeleteSla = async (id: number) => {
    if (!confirm("Delete this SLA config?")) return;
    await deleteSla.mutateAsync({ id });
    refetchSla();
  };

  const slaList = (slaConfigs as any[]) ?? [];

  return (
    <Layout>
      <PageHeader title="Settings" subtitle="Application configuration" />

      <div className="p-6">
        <Tabs defaultValue="app">
          <TabsList className="text-xs h-8">
            <TabsTrigger value="app">App Settings</TabsTrigger>
            <TabsTrigger value="sla">SLA Configs ({slaList.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="app" className="mt-4">
            <form onSubmit={handleSaveSettings} className="max-w-xl space-y-4">
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm">Branding</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-2 gap-4">
                  <div className="col-span-2 space-y-1.5">
                    <Label className="text-xs">App Name</Label>
                    <Input value={appForm.appName ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, appName: e.target.value }))} />
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <Label className="text-xs">Logo URL</Label>
                    <Input value={appForm.logoUrl ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, logoUrl: e.target.value }))} placeholder="https://..." />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Primary Color</Label>
                    <div className="flex gap-2">
                      <input type="color" value={appForm.primaryColor ?? "#6366f1"} onChange={e => setAppForm((f: any) => ({ ...f, primaryColor: e.target.value }))} className="w-9 h-9 border border-border rounded cursor-pointer" />
                      <Input value={appForm.primaryColor ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, primaryColor: e.target.value }))} className="font-mono text-xs" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Accent Color</Label>
                    <div className="flex gap-2">
                      <input type="color" value={appForm.accentColor ?? "#06b6d4"} onChange={e => setAppForm((f: any) => ({ ...f, accentColor: e.target.value }))} className="w-9 h-9 border border-border rounded cursor-pointer" />
                      <Input value={appForm.accentColor ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, accentColor: e.target.value }))} className="font-mono text-xs" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Theme</Label>
                    <select value={appForm.theme ?? "light"} onChange={e => setAppForm((f: any) => ({ ...f, theme: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm">System</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Support Email</Label>
                    <Input type="email" value={appForm.supportEmail ?? ""} onChange={e => setAppForm((f: any) => ({ ...f, supportEmail: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Max File Upload (MB)</Label>
                    <Input type="number" value={appForm.maxFileUploadMb ?? 10} onChange={e => setAppForm((f: any) => ({ ...f, maxFileUploadMb: parseInt(e.target.value) }))} min={1} max={100} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Session Timeout (min)</Label>
                    <Input type="number" value={appForm.sessionTimeoutMinutes ?? 60} onChange={e => setAppForm((f: any) => ({ ...f, sessionTimeoutMinutes: parseInt(e.target.value) }))} min={5} />
                  </div>
                </CardContent>
              </Card>

              <Button type="submit" disabled={updateSettings.isPending}>
                {updateSettings.isPending ? "Saving..." : "Save Settings"}
              </Button>
            </form>
          </TabsContent>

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
                        <button onClick={() => handleDeleteSla(s.id)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive">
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
                  <Input
                    type="number"
                    value={slaForm[k]}
                    onChange={e => setSlaForm((f: any) => ({ ...f, [k]: parseInt(e.target.value) }))}
                    min={1}
                  />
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
