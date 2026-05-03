import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Layout, PageHeader } from "@/components/layout";
import { useCreateTask, useListVendors, useListForms, useListSlaConfigs, useListDepartments } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, X } from "lucide-react";

export default function NewTaskPage() {
  const [, setLocation] = useLocation();
  const [form, setForm] = useState({
    title: "", description: "", priority: "medium", dueDate: "",
    formId: "", slaConfigId: "", departmentId: "",
  });
  const [vendorIds, setVendorIds] = useState<number[]>([]);
  const [error, setError] = useState("");

  const { data: vendorsData } = useListVendors({ limit: 100 });
  const { data: formsData } = useListForms({ limit: 50 });
  const { data: slaData } = useListSlaConfigs();
  const { data: depts } = useListDepartments();
  const createTask = useCreateTask();

  const vendors = vendorsData?.data ?? [];
  const forms = formsData?.data ?? [];
  const slaConfigs = (slaData as any[]) ?? [];
  const departments = (depts as any[]) ?? [];

  const toggleVendor = (id: number) =>
    setVendorIds(ids => ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (vendorIds.length === 0) { setError("Select at least one vendor"); return; }
    setError("");
    try {
      const task = await createTask.mutateAsync({
        data: {
          title: form.title,
          description: form.description,
          priority: form.priority,
          vendorIds,
          ...(form.dueDate ? { dueDate: new Date(form.dueDate).toISOString() } : {}),
          ...(form.formId ? { formId: parseInt(form.formId) } : {}),
          ...(form.slaConfigId ? { slaConfigId: parseInt(form.slaConfigId) } : {}),
          ...(form.departmentId ? { departmentId: parseInt(form.departmentId) } : {}),
        }
      });
      setLocation(`/tasks/${task.id}`);
    } catch (err: any) {
      setError(err?.data?.detail ?? err?.message ?? "Failed to create task");
    }
  };

  return (
    <Layout>
      <PageHeader
        title="New Task"
        subtitle="Assign a task to vendors"
        action={
          <Link href="/tasks">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Button>
          </Link>
        }
      />
      <div className="p-6 max-w-3xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm">Task Details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Title *</Label>
                <Input value={form.title} onChange={set("title")} required placeholder="e.g. KYC Verification" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Description</Label>
                <Textarea value={form.description} onChange={set("description")} rows={3} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Priority</Label>
                <select value={form.priority} onChange={set("priority")} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  {["low","medium","high","critical"].map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Due Date</Label>
                <Input type="datetime-local" value={form.dueDate} onChange={set("dueDate")} className="text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Form Template</Label>
                <select value={form.formId} onChange={set("formId")} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  <option value="">None</option>
                  {forms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">SLA Config</Label>
                <select value={form.slaConfigId} onChange={set("slaConfigId")} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  <option value="">Default</option>
                  {slaConfigs.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Department</Label>
                <select value={form.departmentId} onChange={set("departmentId")} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  <option value="">None</option>
                  {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm">Assign Vendors *</CardTitle></CardHeader>
            <CardContent>
              {vendorIds.length > 0 && (
                <div className="flex gap-1.5 flex-wrap mb-3">
                  {vendorIds.map(id => {
                    const v = vendors.find(v => v.id === id);
                    return v ? (
                      <span key={id} className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary text-xs rounded border border-primary/20">
                        {v.companyName}
                        <button type="button" onClick={() => toggleVendor(id)}><X className="w-3 h-3" /></button>
                      </span>
                    ) : null;
                  })}
                </div>
              )}
              <div className="max-h-48 overflow-y-auto border border-border rounded">
                {vendors.map(v => (
                  <label key={v.id} className="flex items-center gap-3 px-3 py-2 hover:bg-muted/30 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vendorIds.includes(v.id)}
                      onChange={() => toggleVendor(v.id)}
                      className="w-3.5 h-3.5"
                    />
                    <div>
                      <span className="text-sm">{v.companyName}</span>
                      <span className="text-xs text-muted-foreground ml-2">{v.vendorId}</span>
                    </div>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>

          {error && <div className="text-destructive text-sm bg-destructive/10 px-3 py-2 rounded">{error}</div>}

          <div className="flex gap-2">
            <Button type="submit" disabled={createTask.isPending}>
              {createTask.isPending ? "Creating..." : "Create Task"}
            </Button>
            <Link href="/tasks"><Button type="button" variant="outline">Cancel</Button></Link>
          </div>
        </form>
      </div>
    </Layout>
  );
}
