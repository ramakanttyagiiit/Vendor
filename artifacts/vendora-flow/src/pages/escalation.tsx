import { useState } from "react";
import { Layout, PageHeader } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, ChevronDown, ChevronRight, AlertTriangle, Clock, Edit2, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

const ACTION_COLORS: Record<string, string> = {
  notify: "bg-blue-500/15 text-blue-400",
  reassign: "bg-amber-500/15 text-amber-400",
  both: "bg-purple-500/15 text-purple-400",
};

interface EscalationLevel {
  id?: number;
  levelNumber: number;
  thresholdHours: number;
  label: string;
  assigneeUserIds: number[];
  notifyUserIds: number[];
  actionType: string;
}

interface EscalationMatrix {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
  levels: EscalationLevel[];
  createdAt: string;
}

function useFetch<T>(url: string, options?: RequestInit) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const execute = async (body?: unknown, method = "GET") => {
    setLoading(true);
    setError("");
    try {
      const token = JSON.parse(localStorage.getItem("auth-storage") || "{}").state?.token;
      const res = await fetch(`${BASE}${url}`, {
        method: body !== undefined ? method : "GET",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        ...options,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.detail || `HTTP ${res.status}`);
      setData(json);
      return json;
    } catch (e: any) {
      setError(e.message);
      throw e;
    } finally {
      setLoading(false);
    }
  };
  return { data, loading, error, execute };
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

export default function EscalationPage() {
  const [matrices, setMatrices] = useState<EscalationMatrix[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [form, setForm] = useState({ name: "", description: "" });
  const [levels, setLevels] = useState<Omit<EscalationLevel, "id">[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadMatrices = async () => {
    setLoading(true);
    try {
      const token = JSON.parse(localStorage.getItem("auth-storage") || "{}").state?.token;
      const res = await fetch(`${BASE}/api/escalation`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setMatrices(Array.isArray(data) ? data : []);
    } catch {
      setMatrices([]);
    } finally {
      setLoading(false);
    }
  };

  useState(() => { loadMatrices(); });

  const addLevel = () => setLevels(prev => [...prev, {
    levelNumber: prev.length + 1,
    thresholdHours: (prev.length + 1) * 24,
    label: `Level ${prev.length + 1}`,
    assigneeUserIds: [],
    notifyUserIds: [],
    actionType: "notify",
  }]);

  const updateLevel = (i: number, updates: Partial<EscalationLevel>) =>
    setLevels(prev => prev.map((l, idx) => idx === i ? { ...l, ...updates } : l));

  const removeLevel = (i: number) =>
    setLevels(prev => prev.filter((_, idx) => idx !== i));

  const handleSave = async () => {
    if (!form.name.trim()) return setError("Name is required");
    setSaving(true);
    setError("");
    try {
      const res = await apiCall("/api/escalation", "POST", {
        name: form.name, description: form.description || null,
        levels: levels.map(l => ({
          levelNumber: l.levelNumber, thresholdHours: l.thresholdHours,
          label: l.label, assigneeUserIds: l.assigneeUserIds,
          notifyUserIds: l.notifyUserIds, actionType: l.actionType,
        })),
      });
      if (!res.ok) throw new Error("Save failed");
      setShowCreate(false);
      setForm({ name: "", description: "" });
      setLevels([]);
      loadMatrices();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this escalation matrix?")) return;
    await apiCall(`/api/escalation/${id}`, "DELETE");
    loadMatrices();
  };

  const toggleActive = async (m: EscalationMatrix) => {
    await apiCall(`/api/escalation/${m.id}`, "PATCH", { isActive: !m.isActive });
    loadMatrices();
  };

  const addLevelToMatrix = async (matrixId: number) => {
    const matrix = matrices.find(m => m.id === matrixId);
    if (!matrix) return;
    const next = matrix.levels.length + 1;
    await apiCall(`/api/escalation/${matrixId}/levels`, "POST", {
      levelNumber: next,
      thresholdHours: next * 24,
      label: `Level ${next}`,
      assigneeUserIds: [],
      notifyUserIds: [],
      actionType: "notify",
    });
    loadMatrices();
  };

  const deleteLevelFromMatrix = async (matrixId: number, levelId: number) => {
    await apiCall(`/api/escalation/${matrixId}/levels/${levelId}`, "DELETE");
    loadMatrices();
  };

  return (
    <Layout>
      <PageHeader
        title="Escalation Matrix"
        subtitle="Multi-level, time-based auto-escalation rules for overdue tasks"
        action={
          <Button size="sm" className="gap-1.5" onClick={() => setShowCreate(true)}>
            <Plus className="w-3.5 h-3.5" /> New Matrix
          </Button>
        }
      />

      <div className="p-6 space-y-4">
        {/* Create Modal */}
        {showCreate && (
          <Card className="border-primary/30">
            <CardHeader className="pb-3 flex-row items-center justify-between">
              <CardTitle className="text-sm">Create Escalation Matrix</CardTitle>
              <button onClick={() => { setShowCreate(false); setLevels([]); setError(""); }}>
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Matrix Name *</Label>
                  <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Standard Escalation" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Description</Label>
                  <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional description" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Escalation Levels</Label>
                  <Button type="button" size="sm" variant="outline" onClick={addLevel} className="h-6 text-xs gap-1">
                    <Plus className="w-3 h-3" /> Add Level
                  </Button>
                </div>

                {levels.length === 0 ? (
                  <div className="py-4 text-center border border-dashed border-border rounded text-xs text-muted-foreground">
                    No levels yet — add escalation levels above
                  </div>
                ) : (
                  <div className="space-y-2">
                    {levels.map((level, i) => (
                      <LevelEditor key={i} level={level} index={i}
                        onChange={updates => updateLevel(i, updates)}
                        onDelete={() => removeLevel(i)} />
                    ))}
                  </div>
                )}
              </div>

              {error && <p className="text-xs text-destructive">{error}</p>}
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSave} disabled={saving}>
                  {saving ? "Saving..." : "Create Matrix"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setShowCreate(false); setLevels([]); }}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Matrix List */}
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="border border-border rounded-lg p-4 animate-pulse">
              <div className="h-4 bg-muted rounded w-1/3 mb-2" />
              <div className="h-3 bg-muted rounded w-1/2" />
            </div>
          ))
        ) : matrices.length === 0 ? (
          <div className="border border-border rounded-lg p-12 text-center">
            <AlertTriangle className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No escalation matrices configured</p>
            <Button variant="outline" size="sm" className="mt-3 gap-1.5" onClick={() => setShowCreate(true)}>
              <Plus className="w-3.5 h-3.5" /> Create First Matrix
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {matrices.map(matrix => (
              <Card key={matrix.id} className={cn(!matrix.isActive && "opacity-60")}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setExpanded(expanded === matrix.id ? null : matrix.id)}>
                        {expanded === matrix.id
                          ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
                          : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                      </button>
                      <span className="text-sm font-medium">{matrix.name}</span>
                      <Badge variant="outline" className={cn("text-[10px]", matrix.isActive ? "border-emerald-500/30 text-emerald-400" : "border-white/15 text-white/35")}>
                        {matrix.isActive ? "Active" : "Inactive"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{matrix.levels.length} levels</span>
                    </div>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => toggleActive(matrix)}>
                        {matrix.isActive ? "Disable" : "Enable"}
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => addLevelToMatrix(matrix.id)}>
                        <Plus className="w-3 h-3" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(matrix.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                  {matrix.description && (
                    <p className="text-xs text-muted-foreground ml-6">{matrix.description}</p>
                  )}
                </CardHeader>

                {expanded === matrix.id && (
                  <CardContent className="pt-0">
                    {matrix.levels.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-3">No levels — add one with the + button</p>
                    ) : (
                      <div className="space-y-2">
                        <EscalationChain levels={matrix.levels}
                          onDelete={(lvlId) => deleteLevelFromMatrix(matrix.id, lvlId)} />
                      </div>
                    )}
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

function LevelEditor({ level, index, onChange, onDelete }: {
  level: Omit<EscalationLevel, "id">;
  index: number;
  onChange: (u: Partial<EscalationLevel>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="border border-border rounded-lg p-3 bg-muted/20">
      <div className="flex items-center gap-2 mb-2">
        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold shrink-0">
          {index + 1}
        </span>
        <Input
          value={level.label}
          onChange={e => onChange({ label: e.target.value })}
          placeholder="Level label"
          className="h-7 text-xs flex-1"
        />
        <select
          value={level.actionType}
          onChange={e => onChange({ actionType: e.target.value })}
          className="h-7 text-xs border border-border rounded px-2 bg-background"
        >
          <option value="notify">Notify</option>
          <option value="reassign">Reassign</option>
          <option value="both">Both</option>
        </select>
        <button onClick={onDelete} className="text-muted-foreground hover:text-destructive">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex items-center gap-2 ml-7">
        <Clock className="w-3 h-3 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">Trigger after</span>
        <Input
          type="number"
          value={level.thresholdHours}
          onChange={e => onChange({ thresholdHours: parseInt(e.target.value) || 0 })}
          className="h-6 w-20 text-xs"
          min={1}
        />
        <span className="text-xs text-muted-foreground">hours overdue</span>
      </div>
    </div>
  );
}

function EscalationChain({ levels, onDelete }: {
  levels: EscalationLevel[];
  onDelete: (id: number) => void;
}) {
  const sorted = [...levels].sort((a, b) => a.levelNumber - b.levelNumber);
  return (
    <div className="flex flex-col gap-0">
      {sorted.map((level, i) => (
        <div key={level.id}>
          <div className="flex items-start gap-3 py-2">
            <div className="flex flex-col items-center">
              <div className={cn(
                "flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold",
                "bg-primary text-white"
              )}>
                {level.levelNumber}
              </div>
              {i < sorted.length - 1 && (
                <div className="w-0.5 h-4 bg-border mt-1" />
              )}
            </div>
            <div className="flex-1 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium">{level.label}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] text-muted-foreground">
                    <Clock className="w-2.5 h-2.5 inline mr-0.5" />
                    After {level.thresholdHours}h
                  </span>
                  <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium", ACTION_COLORS[level.actionType] ?? "bg-slate-100 text-slate-700")}>
                    {level.actionType}
                  </span>
                  {level.assigneeUserIds.length > 0 && (
                    <span className="text-[10px] text-muted-foreground">
                      {level.assigneeUserIds.length} assignee(s)
                    </span>
                  )}
                  {level.notifyUserIds.length > 0 && (
                    <span className="text-[10px] text-muted-foreground">
                      {level.notifyUserIds.length} notified
                    </span>
                  )}
                </div>
              </div>
              <button onClick={() => level.id && onDelete(level.id)}
                className="text-muted-foreground hover:text-destructive p-1 rounded">
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
