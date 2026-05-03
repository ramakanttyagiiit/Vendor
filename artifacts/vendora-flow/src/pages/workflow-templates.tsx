import { useState, useEffect } from "react";
import { Layout, PageHeader } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Edit2, X, GitBranch, ArrowRight, Play, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

interface TemplateStep {
  id?: number;
  templateId?: number;
  title: string;
  description: string | null;
  stepOrder: number;
  dependsOn: number[];
  assignedRole: string | null;
  dueOffsetDays: number;
}

interface WorkflowTemplate {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
  steps: TemplateStep[];
  createdAt: string;
}

function apiCall(url: string, method: string, body?: unknown) {
  const token = JSON.parse(localStorage.getItem("auth-storage") || "{}").state?.token;
  return fetch(`${BASE}${url}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

const ROLES = ["super_admin","ops_team","legal","finance","security","it","viewer"];

const BLANK_STEP = (): Omit<TemplateStep, "id" | "templateId"> => ({
  title: "", description: null, stepOrder: 1, dependsOn: [], assignedRole: null, dueOffsetDays: 1,
});

export default function WorkflowTemplatesPage() {
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  const [form, setForm] = useState({ name: "", description: "" });
  const [steps, setSteps] = useState<Omit<TemplateStep, "id" | "templateId">[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [applyModal, setApplyModal] = useState<{ templateId: number; name: string } | null>(null);
  const [applyTaskId, setApplyTaskId] = useState("");
  const [applying, setApplying] = useState(false);
  const [applyResult, setApplyResult] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    try {
      const token = JSON.parse(localStorage.getItem("auth-storage") || "{}").state?.token;
      const res = await fetch(`${BASE}/api/workflow-templates`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      setTemplates(Array.isArray(d) ? d : []);
    } catch { setTemplates([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const addStep = () => {
    setSteps(prev => [...prev, { ...BLANK_STEP(), stepOrder: prev.length + 1, title: `Step ${prev.length + 1}` }]);
  };

  const updateStep = (i: number, updates: Partial<TemplateStep>) =>
    setSteps(prev => prev.map((s, idx) => idx === i ? { ...s, ...updates } : s));

  const removeStep = (i: number) =>
    setSteps(prev => prev.filter((_, idx) => idx !== i));

  const openCreate = () => {
    setEditId(null);
    setForm({ name: "", description: "" });
    setSteps([]);
    setError("");
    setShowCreate(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) return setError("Name is required");
    setSaving(true); setError("");
    try {
      const payload = {
        name: form.name, description: form.description || null,
        steps: steps.map(s => ({
          title: s.title, description: s.description, stepOrder: s.stepOrder,
          dependsOn: s.dependsOn, assignedRole: s.assignedRole || null,
          dueOffsetDays: s.dueOffsetDays,
        })),
      };
      const res = await apiCall(
        editId ? `/api/workflow-templates/${editId}` : "/api/workflow-templates",
        editId ? "PATCH" : "POST",
        payload,
      );
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail || "Save failed"); }
      setShowCreate(false); setEditId(null);
      load();
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this template? This cannot be undone.")) return;
    await apiCall(`/api/workflow-templates/${id}`, "DELETE");
    load();
  };

  const toggleActive = async (t: WorkflowTemplate) => {
    await apiCall(`/api/workflow-templates/${t.id}`, "PATCH", { isActive: !t.isActive });
    load();
  };

  const handleApply = async () => {
    if (!applyModal || !applyTaskId) return;
    const taskIdNum = parseInt(applyTaskId);
    if (isNaN(taskIdNum)) return;
    setApplying(true); setApplyResult(null);
    try {
      const res = await apiCall(`/api/workflow-templates/${applyModal.templateId}/apply/${taskIdNum}`, "POST");
      const d = await res.json();
      setApplyResult(d);
    } catch (e: any) { setApplyResult({ error: e.message }); }
    finally { setApplying(false); }
  };

  return (
    <Layout>
      <PageHeader
        title="Workflow Templates"
        subtitle="Reusable templates that auto-generate subtasks with dependency rules"
        action={
          <Button size="sm" className="gap-1.5" onClick={openCreate}>
            <Plus className="w-3.5 h-3.5" /> New Template
          </Button>
        }
      />

      <div className="p-6 space-y-4">
        {/* Apply Modal */}
        {applyModal && (
          <Card className="border-primary/30">
            <CardHeader className="pb-3 flex-row items-center justify-between">
              <CardTitle className="text-sm">Apply Template: {applyModal.name}</CardTitle>
              <button onClick={() => { setApplyModal(null); setApplyResult(null); setApplyTaskId(""); }}>
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Parent Task ID (numeric)</Label>
                <Input
                  type="number"
                  value={applyTaskId}
                  onChange={e => setApplyTaskId(e.target.value)}
                  placeholder="Enter task ID from the Tasks page"
                />
              </div>
              {applyResult && (
                <div className={cn("p-3 rounded border text-sm", applyResult.error ? "bg-destructive/10 border-destructive/30 text-destructive" : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400")}>
                  {applyResult.error
                    ? applyResult.error
                    : `✓ Created ${applyResult.subtasksCreated} subtask(s) under Task #${applyResult.parentTaskId}`}
                </div>
              )}
              <div className="flex gap-2">
                <Button size="sm" onClick={handleApply} disabled={applying || !applyTaskId}>
                  {applying ? "Applying..." : "Apply Template"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setApplyModal(null); setApplyResult(null); }}>
                  Close
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Create / Edit Form */}
        {showCreate && (
          <Card className="border-primary/30">
            <CardHeader className="pb-3 flex-row items-center justify-between">
              <CardTitle className="text-sm">{editId ? "Edit Template" : "Create Workflow Template"}</CardTitle>
              <button onClick={() => setShowCreate(false)}><X className="w-4 h-4 text-muted-foreground" /></button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Template Name *</Label>
                  <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Vendor KYC Workflow" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Description</Label>
                  <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Steps ({steps.length})</Label>
                  <Button type="button" size="sm" variant="outline" className="h-6 text-xs gap-1" onClick={addStep}>
                    <Plus className="w-3 h-3" /> Add Step
                  </Button>
                </div>
                {steps.length === 0 ? (
                  <div className="py-6 text-center border border-dashed border-border rounded text-xs text-muted-foreground">
                    Add steps to define the workflow
                  </div>
                ) : (
                  <div className="space-y-2">
                    {steps.map((step, i) => (
                      <StepEditor key={i} step={step} index={i} steps={steps}
                        onChange={u => updateStep(i, u)} onDelete={() => removeStep(i)} />
                    ))}
                  </div>
                )}
              </div>

              {error && <p className="text-xs text-destructive">{error}</p>}
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSave} disabled={saving}>
                  {saving ? "Saving..." : editId ? "Update Template" : "Create Template"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Template List */}
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="border border-border rounded-lg p-4 animate-pulse">
              <div className="h-4 bg-muted rounded w-1/3 mb-2" />
              <div className="h-3 bg-muted rounded w-2/3" />
            </div>
          ))
        ) : templates.length === 0 ? (
          <div className="border border-border rounded-lg p-12 text-center">
            <GitBranch className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No workflow templates yet</p>
            <Button variant="outline" size="sm" className="mt-3 gap-1.5" onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" /> Create First Template
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {templates.map(tmpl => (
              <Card key={tmpl.id} className={cn(!tmpl.isActive && "opacity-60")}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setExpanded(expanded === tmpl.id ? null : tmpl.id)}>
                        {expanded === tmpl.id
                          ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
                          : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                      </button>
                      <GitBranch className="w-4 h-4 text-primary" />
                      <span className="text-sm font-medium">{tmpl.name}</span>
                      <Badge variant="outline" className={cn("text-[10px]", tmpl.isActive ? "border-emerald-500/30 text-emerald-400" : "border-white/15 text-white/35")}>
                        {tmpl.isActive ? "Active" : "Inactive"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{tmpl.steps.length} steps</span>
                    </div>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
                        onClick={() => { setApplyModal({ templateId: tmpl.id, name: tmpl.name }); setApplyResult(null); }}>
                        <Play className="w-3 h-3" /> Apply
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => toggleActive(tmpl)}>
                        {tmpl.isActive ? "Disable" : "Enable"}
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(tmpl.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                  {tmpl.description && (
                    <p className="text-xs text-muted-foreground ml-6">{tmpl.description}</p>
                  )}
                </CardHeader>

                {expanded === tmpl.id && tmpl.steps.length > 0 && (
                  <CardContent className="pt-0">
                    <StepDependencyGraph steps={tmpl.steps} />
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}

function StepEditor({ step, index, steps, onChange, onDelete }: {
  step: Omit<TemplateStep, "id" | "templateId">;
  index: number;
  steps: Omit<TemplateStep, "id" | "templateId">[];
  onChange: (u: Partial<TemplateStep>) => void;
  onDelete: () => void;
}) {
  const prevSteps = steps.slice(0, index);
  return (
    <div className="border border-border rounded-lg p-3 bg-muted/10">
      <div className="flex items-center gap-2 mb-2">
        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold">
          {step.stepOrder}
        </span>
        <Input
          value={step.title}
          onChange={e => onChange({ title: e.target.value })}
          placeholder="Step title"
          className="h-7 text-xs flex-1"
        />
        <select
          value={step.assignedRole || ""}
          onChange={e => onChange({ assignedRole: e.target.value || null })}
          className="h-7 text-xs border border-border rounded px-2 bg-background w-36"
        >
          <option value="">Any Role</option>
          {ROLES.map(r => <option key={r} value={r}>{r.replace("_", " ")}</option>)}
        </select>
        <Input
          type="number"
          value={step.dueOffsetDays}
          onChange={e => onChange({ dueOffsetDays: parseInt(e.target.value) || 1 })}
          className="h-7 w-16 text-xs"
          min={1}
          title="Days from task creation"
        />
        <span className="text-[10px] text-muted-foreground whitespace-nowrap">days</span>
        <button onClick={onDelete} className="text-muted-foreground hover:text-destructive">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {prevSteps.length > 0 && (
        <div className="ml-7 flex flex-wrap gap-1 mt-1">
          <span className="text-[10px] text-muted-foreground mr-1">Depends on:</span>
          {prevSteps.map((s, i) => (
            <label key={i} className="flex items-center gap-1 text-[10px] cursor-pointer">
              <input
                type="checkbox"
                checked={step.dependsOn.includes(i + 1)}
                onChange={e => {
                  const deps = e.target.checked
                    ? [...step.dependsOn, i + 1]
                    : step.dependsOn.filter(d => d !== i + 1);
                  onChange({ dependsOn: deps });
                }}
                className="w-3 h-3"
              />
              <span className="bg-muted px-1 rounded">{s.title || `Step ${i + 1}`}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function StepDependencyGraph({ steps }: { steps: TemplateStep[] }) {
  const sorted = [...steps].sort((a, b) => a.stepOrder - b.stepOrder);
  return (
    <div className="overflow-x-auto">
      <div className="flex items-start gap-2 py-2">
        {sorted.map((step, i) => (
          <div key={step.id ?? i} className="flex items-center gap-2">
            <div className="min-w-[120px] border border-border rounded-lg p-2.5 bg-card">
              <div className="flex items-center gap-1.5 mb-1">
                <span className="flex items-center justify-center w-4 h-4 rounded-full bg-primary text-white text-[9px] font-bold">
                  {step.stepOrder}
                </span>
                <p className="text-xs font-medium truncate max-w-[80px]">{step.title}</p>
              </div>
              <div className="space-y-0.5">
                {step.assignedRole && (
                  <p className="text-[10px] text-muted-foreground">
                    Role: <span className="text-foreground">{step.assignedRole.replace("_", " ")}</span>
                  </p>
                )}
                <p className="text-[10px] text-muted-foreground">+{step.dueOffsetDays}d</p>
                {step.dependsOn.length > 0 && (
                  <p className="text-[10px] text-amber-600">
                    Needs: {step.dependsOn.join(", ")}
                  </p>
                )}
              </div>
            </div>
            {i < sorted.length - 1 && (
              <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
