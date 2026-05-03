import { useState } from "react";
import { Link } from "wouter";
import { Layout, PageHeader } from "@/components/layout";
import { useListTasks } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, ChevronRight, AlertTriangle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-white/[0.07] text-white/45 border-white/[0.12]",
  assigned: "bg-blue-500/15 text-blue-400 border-blue-500/25",
  in_progress: "bg-cyan-500/15 text-cyan-400 border-cyan-500/25",
  submitted: "bg-amber-500/15 text-amber-400 border-amber-500/25",
  ops_review: "bg-purple-500/15 text-purple-400 border-purple-500/25",
  legal_review: "bg-violet-500/15 text-violet-400 border-violet-500/25",
  approved: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
  rejected: "bg-red-500/15 text-red-400 border-red-500/25",
  closed: "bg-white/[0.05] text-white/30 border-white/[0.08]",
};

const PRIORITY_COLORS: Record<string, string> = {
  low: "text-slate-500",
  medium: "text-amber-500",
  high: "text-orange-500",
  critical: "text-red-600",
};

const PRIORITY_DOT: Record<string, string> = {
  low: "bg-slate-400",
  medium: "bg-amber-400",
  high: "bg-orange-500",
  critical: "bg-red-600",
};

export default function TasksPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useListTasks({
    page, limit: 25,
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
  });

  const tasks = data?.data ?? [];
  const meta = data?.meta;

  return (
    <Layout>
      <PageHeader
        title="Tasks"
        subtitle={`${meta?.total ?? 0} tasks`}
        action={
          <Link href="/tasks/new">
            <Button size="sm" className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> New Task
            </Button>
          </Link>
        }
      />

      <div className="p-6 space-y-4">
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
            {["draft","assigned","in_progress","submitted","ops_review","legal_review","approved","rejected","closed"].map(s => (
              <option key={s} value={s}>{s.replace("_", " ")}</option>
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

        {/* Task list */}
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                {["Task ID", "Title", "Vendors", "Status", "Priority", "Due", ""].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-2.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-3 bg-muted rounded animate-pulse w-16" /></td>
                    ))}
                  </tr>
                ))
              ) : tasks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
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
                  <tr key={t.id} className={cn("border-b border-border hover:bg-muted/20 transition-colors", t.slaBreached && "bg-red-500/[0.06]")}>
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
                        {t.status.replace("_", " ")}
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
                      <Link href={`/tasks/${t.id}`}>
                        <a className="inline-flex items-center text-xs text-primary hover:underline">
                          View <ChevronRight className="w-3 h-3 ml-0.5" />
                        </a>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground text-xs">Page {meta.page} of {meta.totalPages}</span>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" onClick={() => setPage(p => p - 1)} disabled={page === 1}>Prev</Button>
              <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page === meta.totalPages}>Next</Button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
