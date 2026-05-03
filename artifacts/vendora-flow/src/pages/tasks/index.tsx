import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Layout, PageHeader } from "@/components/layout";
import { useListTasks } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus, Search, ChevronRight, AlertTriangle, Clock,
  CheckSquare, BookmarkPlus, Bookmark, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Pagination } from "@/components/pagination";
import { useToast } from "@/hooks/use-toast";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
const API = `${BASE}/api`;

async function apiFetch(path: string, options?: RequestInit) {
  const token = localStorage.getItem("vendora_access");
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options?.headers,
    },
  });
  if (!res.ok) throw new Error("API error");
  return res.json();
}

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-white/[0.07] text-white/45 border-white/[0.12]",
  pending_vendor: "bg-blue-500/15 text-blue-400 border-blue-500/25",
  assigned: "bg-blue-500/15 text-blue-400 border-blue-500/25",
  in_progress: "bg-cyan-500/15 text-cyan-400 border-cyan-500/25",
  pending_ops: "bg-amber-500/15 text-amber-400 border-amber-500/25",
  submitted: "bg-amber-500/15 text-amber-400 border-amber-500/25",
  ops_review: "bg-purple-500/15 text-purple-400 border-purple-500/25",
  legal_review: "bg-violet-500/15 text-violet-400 border-violet-500/25",
  approved: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
  rejected: "bg-red-500/15 text-red-400 border-red-500/25",
  closed: "bg-white/[0.05] text-white/30 border-white/[0.08]",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  pending_vendor: "Pending Vendor",
  in_progress: "In Progress",
  pending_ops: "Pending Ops",
  ops_review: "Ops Review",
  legal_review: "Legal Review",
  approved: "Approved",
  rejected: "Rejected",
  closed: "Closed",
};

const PRIORITY_COLORS: Record<string, string> = {
  low: "text-white/35", medium: "text-amber-400",
  high: "text-orange-400", critical: "text-red-400",
};

const PRIORITY_DOT: Record<string, string> = {
  low: "bg-white/25", medium: "bg-amber-400",
  high: "bg-orange-400", critical: "bg-red-400",
};

export default function TasksPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkAction, setBulkAction] = useState("set_priority");
  const [bulkValue, setBulkValue] = useState("high");
  const [savedViewsOpen, setSavedViewsOpen] = useState(false);
  const [saveViewName, setSaveViewName] = useState("");

  const { data, isLoading, refetch } = useListTasks({
    page, limit: 20,
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
  });

  const { data: savedViews } = useQuery<any[]>({
    queryKey: ["saved-views-task"],
    queryFn: () => apiFetch("/saved-views?entity_type=task"),
  });

  const saveViewMutation = useMutation({
    mutationFn: (name: string) =>
      apiFetch("/saved-views", {
        method: "POST",
        body: JSON.stringify({
          entityType: "task",
          name,
          filters: { search, status, priority },
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["saved-views-task"] });
      setSaveViewName("");
      toast({ title: "View saved!" });
    },
  });

  const deleteViewMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/saved-views/${id}`, { method: "DELETE" }).catch(() => null),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved-views-task"] }),
  });

  const bulkMutation = useMutation({
    mutationFn: (payload: { ids: number[]; action: string; value?: string }) =>
      apiFetch("/tasks/bulk", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: (result: any) => {
      toast({ title: result.message });
      setSelected(new Set());
      refetch();
    },
  });

  const tasks = data?.data ?? [];
  const meta = data?.meta;
  const allSelected = tasks.length > 0 && tasks.every(t => selected.has(t.id));

  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(tasks.map(t => t.id)));
  };

  const toggleOne = (id: number) => {
    setSelected(s => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const applyView = (filters: any) => {
    setSearch(filters.search ?? "");
    setStatus(filters.status ?? "");
    setPriority(filters.priority ?? "");
    setPage(1);
  };

  const handleBulk = () => {
    const needsValue = ["set_priority", "set_status"].includes(bulkAction);
    bulkMutation.mutate({
      ids: Array.from(selected),
      action: bulkAction,
      value: needsValue ? bulkValue : undefined,
    });
  };

  return (
    <Layout>
      <PageHeader
        title="Tasks"
        subtitle={`${meta?.total ?? 0} tasks`}
        action={
          <div className="flex gap-2">
            <Button
              variant="outline" size="sm"
              className="gap-1.5"
              onClick={() => setSavedViewsOpen(v => !v)}
            >
              <Bookmark className="w-3.5 h-3.5" />
              {savedViewsOpen ? "Hide Views" : "Saved Views"}
            </Button>
            <Link href="/tasks/new">
              <Button size="sm" className="gap-1.5">
                <Plus className="w-3.5 h-3.5" /> New Task
              </Button>
            </Link>
          </div>
        }
      />

      <div className="p-6 space-y-4">
        {/* Saved Views */}
        {savedViewsOpen && (
          <div className="border border-border rounded-lg p-3 bg-muted/20 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-foreground">Saved Filters</p>
              <div className="flex gap-2">
                <Input
                  value={saveViewName}
                  onChange={e => setSaveViewName(e.target.value)}
                  placeholder="View name..."
                  className="h-7 text-xs w-40"
                />
                <Button
                  size="sm" variant="outline"
                  className="h-7 gap-1 text-xs"
                  disabled={!saveViewName || saveViewMutation.isPending}
                  onClick={() => saveViewMutation.mutate(saveViewName)}
                >
                  <BookmarkPlus className="w-3 h-3" />
                  Save Current
                </Button>
              </div>
            </div>
            {(savedViews ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">No saved views yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(savedViews ?? []).map((v: any) => (
                  <div key={v.id} className="flex items-center gap-1 bg-blue-500/10 border border-blue-500/20 rounded px-2 py-1">
                    <button
                      className="text-xs text-blue-400 hover:text-blue-300"
                      onClick={() => applyView(v.filters)}
                    >
                      {v.name}
                    </button>
                    <button onClick={() => deleteViewMutation.mutate(v.id)}>
                      <X className="w-3 h-3 text-muted-foreground hover:text-foreground" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Filters */}
        <div className="flex gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <select
            value={status}
            onChange={e => { setStatus(e.target.value); setPage(1); }}
            className="h-8 text-sm border border-border rounded px-2 bg-background text-foreground"
          >
            <option value="">All Statuses</option>
            {[
              ["draft","Draft"],
              ["pending_vendor","Pending Vendor"],
              ["pending_ops","Pending Ops"],
              ["ops_review","Ops Review"],
              ["legal_review","Legal Review"],
              ["approved","Approved"],
              ["rejected","Rejected"],
              ["closed","Closed"],
            ].map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
          <select
            value={priority}
            onChange={e => { setPriority(e.target.value); setPage(1); }}
            className="h-8 text-sm border border-border rounded px-2 bg-background text-foreground"
          >
            <option value="">All Priorities</option>
            {["low", "medium", "high", "critical"].map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        {/* Bulk action bar */}
        {selected.size > 0 && (
          <div className="flex items-center gap-3 bg-blue-500/10 border border-blue-500/25 rounded-lg px-3 py-2">
            <CheckSquare className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="text-sm text-blue-400 font-medium">{selected.size} selected</span>
            <select
              value={bulkAction}
              onChange={e => setBulkAction(e.target.value)}
              className="h-7 text-xs border border-blue-500/30 rounded px-2 bg-background text-foreground ml-2"
            >
              <option value="set_priority">Set Priority</option>
              <option value="set_status">Set Status</option>
              <option value="delete">Delete</option>
            </select>
            {bulkAction === "set_priority" && (
              <select
                value={bulkValue}
                onChange={e => setBulkValue(e.target.value)}
                className="h-7 text-xs border border-blue-500/30 rounded px-2 bg-background text-foreground"
              >
                {["low", "medium", "high", "critical"].map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            )}
            {bulkAction === "set_status" && (
              <select
                value={bulkValue}
                onChange={e => setBulkValue(e.target.value)}
                className="h-7 text-xs border border-blue-500/30 rounded px-2 bg-background text-foreground"
              >
                {["assigned","in_progress","approved","rejected","closed"].map(s => (
                  <option key={s} value={s}>{s.replace("_", " ")}</option>
                ))}
              </select>
            )}
            <Button
              size="sm" variant="default"
              className="h-7 text-xs gap-1.5"
              disabled={bulkMutation.isPending}
              onClick={handleBulk}
            >
              Apply
            </Button>
            <button
              className="ml-auto text-muted-foreground hover:text-foreground"
              onClick={() => setSelected(new Set())}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Task list */}
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                <th className="px-3 py-2.5 w-8">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    className="rounded border-border"
                  />
                </th>
                {["Task ID", "Title", "Vendors", "Status", "Priority", "Due", ""].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-2.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-3 bg-muted rounded animate-pulse w-16" /></td>
                    ))}
                  </tr>
                ))
              ) : tasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center">
                    <p className="text-sm text-muted-foreground">No tasks found</p>
                    <Link href="/tasks/new">
                      <Button variant="outline" size="sm" className="mt-3 gap-1.5">
                        <Plus className="w-3.5 h-3.5" /> Create first task
                      </Button>
                    </Link>
                  </td>
                </tr>
              ) : tasks.map(t => {
                const isOverdue = t.dueDate && new Date(t.dueDate) < new Date() && !["approved","closed","rejected"].includes(t.status);
                const remainHours = t.slaRemainingHours;
                return (
                  <tr
                    key={t.id}
                    className={cn(
                      "border-b border-border hover:bg-muted/20 transition-colors",
                      t.slaBreached && "bg-red-500/[0.06]",
                      selected.has(t.id) && "bg-blue-500/[0.04]"
                    )}
                  >
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(t.id)}
                        onChange={() => toggleOne(t.id)}
                        className="rounded border-border"
                      />
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-muted-foreground">{t.taskId}</td>
                    <td className="px-4 py-3 max-w-[200px]">
                      <p className="text-sm font-medium text-foreground truncate">{t.title}</p>
                      {t.departmentName && <p className="text-xs text-muted-foreground">{t.departmentName}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-muted-foreground">{t.vendorNames?.slice(0, 2).join(", ") || "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("inline-flex px-1.5 py-0.5 rounded text-[11px] font-medium border", STATUS_COLORS[t.status] ?? "bg-slate-100 text-slate-700")}>
                        {STATUS_LABELS[t.status] ?? t.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className={cn("w-1.5 h-1.5 rounded-full", PRIORITY_DOT[t.priority] ?? "bg-slate-400")} />
                        <span className={cn("text-xs capitalize", PRIORITY_COLORS[t.priority])}>{t.priority}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {t.dueDate ? (
                        <div className={cn("flex items-center gap-1 text-xs", isOverdue ? "text-red-400" : "text-muted-foreground")}>
                          {isOverdue && <AlertTriangle className="w-3 h-3" />}
                          {new Date(t.dueDate).toLocaleDateString()}
                          {remainHours != null && remainHours > 0 && remainHours < 24 && (
                            <span className="text-amber-400 flex items-center gap-0.5 ml-1">
                              <Clock className="w-2.5 h-2.5" />{Math.round(remainHours)}h
                            </span>
                          )}
                        </div>
                      ) : <span className="text-xs text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/tasks/${t.id}`} className="inline-flex items-center text-xs text-primary hover:underline">
                        View <ChevronRight className="w-3 h-3 ml-0.5" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={page}
          totalPages={meta?.totalPages ?? 1}
          onPageChange={setPage}
          totalItems={meta?.total}
          pageSize={20}
        />
      </div>
    </Layout>
  );
}
