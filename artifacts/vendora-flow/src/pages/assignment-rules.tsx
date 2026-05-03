import { useState, useEffect } from "react";
import { Layout, PageHeader } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Edit2, X, Users, Zap, ChevronUp, ChevronDown, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

const RULE_COLORS: Record<string, string> = {
  round_robin: "bg-blue-500/15 text-blue-400",
  load_balanced: "bg-emerald-500/15 text-emerald-400",
  skill_based: "bg-purple-500/15 text-purple-400",
};

const RULE_ICONS: Record<string, string> = {
  round_robin: "⟳",
  load_balanced: "⚖",
  skill_based: "🎯",
};

interface AssignmentRule {
  id: number;
  name: string;
  ruleType: string;
  conditions: Record<string, any>;
  userPool: number[];
  priority: number;
  isActive: boolean;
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

const BLANK_FORM = {
  name: "", ruleType: "round_robin", userPoolStr: "", priority: "0",
  condPriority: "", condDeptId: "", condSkills: "",
};

export default function AssignmentRulesPage() {
  const [rules, setRules] = useState<AssignmentRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [testResult, setTestResult] = useState<any>(null);
  const [testing, setTesting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const token = JSON.parse(localStorage.getItem("auth-storage") || "{}").state?.token;
      const res = await fetch(`${BASE}/api/assignment-rules`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      setRules(Array.isArray(d) ? d : []);
    } catch { setRules([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditId(null);
    setForm(BLANK_FORM);
    setError("");
    setShowForm(true);
  };

  const openEdit = (r: AssignmentRule) => {
    setEditId(r.id);
    setForm({
      name: r.name,
      ruleType: r.ruleType,
      userPoolStr: r.userPool.join(", "),
      priority: String(r.priority),
      condPriority: r.conditions?.priority || "",
      condDeptId: r.conditions?.department_id ? String(r.conditions.department_id) : "",
      condSkills: (r.conditions?.skills || []).join(", "),
    });
    setError("");
    setShowForm(true);
  };

  const buildPayload = () => {
    const userPool = form.userPoolStr.split(",").map(s => parseInt(s.trim())).filter(n => !isNaN(n));
    const conditions: Record<string, any> = {};
    if (form.condPriority) conditions.priority = form.condPriority;
    if (form.condDeptId) conditions.department_id = parseInt(form.condDeptId);
    if (form.condSkills) conditions.skills = form.condSkills.split(",").map(s => s.trim()).filter(Boolean);
    return { name: form.name, ruleType: form.ruleType, userPool, priority: parseInt(form.priority) || 0, conditions };
  };

  const handleSave = async () => {
    if (!form.name.trim()) return setError("Name is required");
    const pool = form.userPoolStr.split(",").map(s => parseInt(s.trim())).filter(n => !isNaN(n));
    if (pool.length === 0) return setError("At least one user ID required in User Pool");
    setSaving(true); setError("");
    try {
      const payload = buildPayload();
      const res = await apiCall(
        editId ? `/api/assignment-rules/${editId}` : "/api/assignment-rules",
        editId ? "PATCH" : "POST",
        payload,
      );
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail || "Save failed"); }
      setShowForm(false); setEditId(null);
      load();
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this rule?")) return;
    await apiCall(`/api/assignment-rules/${id}`, "DELETE");
    load();
  };

  const toggleActive = async (r: AssignmentRule) => {
    await apiCall(`/api/assignment-rules/${r.id}`, "PATCH", { isActive: !r.isActive });
    load();
  };

  const handleTest = async () => {
    setTesting(true); setTestResult(null);
    try {
      const token = JSON.parse(localStorage.getItem("auth-storage") || "{}").state?.token;
      const res = await fetch(`${BASE}/api/assignment-rules/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ priority: null, departmentId: null, skills: [] }),
      });
      setTestResult(await res.json());
    } catch { setTestResult({ reason: "Test failed" }); }
    finally { setTesting(false); }
  };

  return (
    <Layout>
      <PageHeader
        title="Auto-Assignment Rules"
        subtitle="Round-robin, load-balanced, and skill-based task assignment"
        action={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={handleTest} disabled={testing}>
              <Zap className="w-3.5 h-3.5" /> {testing ? "Testing..." : "Test Rules"}
            </Button>
            <Button size="sm" className="gap-1.5" onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" /> New Rule
            </Button>
          </div>
        }
      />

      <div className="p-6 space-y-4">
        {testResult && (
          <div className={cn("p-3 rounded-lg border text-sm", testResult.assignedUserId ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-amber-500/10 border-amber-500/20 text-amber-400")}>
            {testResult.assignedUserId
              ? <><strong>Assigned to:</strong> {testResult.assignedUserName} (ID: {testResult.assignedUserId}) — {testResult.reason}</>
              : <>{testResult.reason}</>}
            <button className="ml-2 text-muted-foreground" onClick={() => setTestResult(null)}><X className="w-3 h-3 inline" /></button>
          </div>
        )}

        {showForm && (
          <Card className="border-primary/30">
            <CardHeader className="pb-3 flex-row items-center justify-between">
              <CardTitle className="text-sm">{editId ? "Edit Rule" : "New Assignment Rule"}</CardTitle>
              <button onClick={() => setShowForm(false)}><X className="w-4 h-4 text-muted-foreground" /></button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-xs">Rule Name *</Label>
                  <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Ops Round Robin" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Priority (higher = first)</Label>
                  <Input type="number" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Rule Type</Label>
                  <select value={form.ruleType} onChange={e => setForm(f => ({ ...f, ruleType: e.target.value }))}
                    className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                    <option value="round_robin">Round Robin — rotate users in order</option>
                    <option value="load_balanced">Load Balanced — fewest open tasks</option>
                    <option value="skill_based">Skill Based — match by role/skill</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">User Pool (comma-separated IDs) *</Label>
                  <Input value={form.userPoolStr} onChange={e => setForm(f => ({ ...f, userPoolStr: e.target.value }))} placeholder="1, 2, 3" />
                </div>
              </div>

              <div className="border border-border rounded-lg p-3 space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Conditions (optional — leave blank to match all tasks)</p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Task Priority</Label>
                    <select value={form.condPriority} onChange={e => setForm(f => ({ ...f, condPriority: e.target.value }))}
                      className="w-full h-8 text-xs border border-border rounded px-2 bg-background">
                      <option value="">Any</option>
                      {["low","medium","high","critical"].map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Department ID</Label>
                    <Input className="h-8 text-xs" value={form.condDeptId} onChange={e => setForm(f => ({ ...f, condDeptId: e.target.value }))} placeholder="e.g. 2" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Skills (comma-sep roles)</Label>
                    <Input className="h-8 text-xs" value={form.condSkills} onChange={e => setForm(f => ({ ...f, condSkills: e.target.value }))} placeholder="legal, ops_team" />
                  </div>
                </div>
              </div>

              {error && <p className="text-xs text-destructive">{error}</p>}
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSave} disabled={saving}>
                  {saving ? "Saving..." : editId ? "Update Rule" : "Create Rule"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="border border-border rounded-lg p-4 animate-pulse">
              <div className="h-4 bg-muted rounded w-1/3 mb-2" />
              <div className="h-3 bg-muted rounded w-1/2" />
            </div>
          ))
        ) : rules.length === 0 ? (
          <div className="border border-border rounded-lg p-12 text-center">
            <Users className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No assignment rules configured</p>
            <Button variant="outline" size="sm" className="mt-3 gap-1.5" onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" /> Create First Rule
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Rules are evaluated in priority order (highest first). First match wins.</p>
            {rules.map((rule, i) => (
              <div key={rule.id} className={cn(
                "border border-border rounded-lg p-4 flex items-center gap-4",
                !rule.isActive && "opacity-60 bg-muted/20"
              )}>
                <div className="flex flex-col items-center gap-0.5">
                  <span className="text-lg">{RULE_ICONS[rule.ruleType] ?? "•"}</span>
                  <span className="text-[10px] text-muted-foreground">P{rule.priority}</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium">{rule.name}</span>
                    <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium", RULE_COLORS[rule.ruleType] ?? "bg-slate-100 text-slate-600")}>
                      {rule.ruleType.replace("_", " ")}
                    </span>
                    <Badge variant="outline" className={cn("text-[10px]", rule.isActive ? "border-emerald-500/30 text-emerald-400" : "border-white/15 text-white/35")}>
                      {rule.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span><Users className="w-3 h-3 inline mr-0.5" />{rule.userPool.length} users in pool</span>
                    {Object.keys(rule.conditions || {}).length > 0 && (
                      <span>{Object.keys(rule.conditions).length} condition(s)</span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => toggleActive(rule)}>
                    {rule.isActive ? "Disable" : "Enable"}
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEdit(rule)}>
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                    onClick={() => handleDelete(rule.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
