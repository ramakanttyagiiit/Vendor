import { useState } from "react";
import { Layout, PageHeader } from "@/components/layout";
import { useListAuditLogs } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

const ENTITY_COLORS: Record<string, string> = {
  vendor: "bg-blue-500/15 text-blue-400",
  task: "bg-purple-500/15 text-purple-400",
  user: "bg-emerald-500/15 text-emerald-400",
  form: "bg-amber-500/15 text-amber-400",
  department: "bg-cyan-500/15 text-cyan-400",
  settings: "bg-white/[0.07] text-white/50",
  role: "bg-indigo-500/15 text-indigo-400",
  report_schedule: "bg-rose-500/15 text-rose-400",
  escalation_matrix: "bg-orange-500/15 text-orange-400",
  assignment_rule: "bg-teal-500/15 text-teal-400",
  workflow_template: "bg-lime-500/15 text-lime-400",
};

const ALL_ENTITY_TYPES = [
  "vendor", "task", "user", "form", "department", "settings",
  "role", "report_schedule", "escalation_matrix", "assignment_rule", "workflow_template",
];

export default function AuditPage() {
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useListAuditLogs({
    page, limit: 50,
    ...(entityType ? { entity_type: entityType } : {}),
    ...(action ? { action } : {}),
  } as any);

  const logs = data?.data ?? [];
  const meta = data?.meta;

  return (
    <Layout>
      <PageHeader title="Audit Logs" subtitle="Full system audit trail" />

      <div className="p-6 space-y-4">
        <div className="flex gap-2 flex-wrap">
          <select
            value={entityType}
            onChange={e => { setEntityType(e.target.value); setPage(1); }}
            className="h-8 text-sm border border-border rounded px-2 bg-background text-foreground"
          >
            <option value="">All Entities</option>
            {ALL_ENTITY_TYPES.map(e => (
              <option key={e} value={e}>{e.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</option>
            ))}
          </select>
          <select
            value={action}
            onChange={e => { setAction(e.target.value); setPage(1); }}
            className="h-8 text-sm border border-border rounded px-2 bg-background text-foreground"
          >
            <option value="">All Actions</option>
            {["created","updated","deleted","invited","login","submitted","approved","rejected",
              "permissions_updated","run","escalated","template_applied"].map(a => (
              <option key={a} value={a}>{a.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</option>
            ))}
          </select>
        </div>

        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                {["Entity", "Action", "Description", "User", "Timestamp"].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-2.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-3 bg-muted rounded animate-pulse w-16" /></td>
                    ))}
                  </tr>
                ))
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center">
                    <Shield className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No audit records</p>
                  </td>
                </tr>
              ) : logs.map((l: any) => (
                <tr key={l.id} className="border-b border-border hover:bg-muted/20">
                  <td className="px-4 py-2.5">
                    <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium capitalize", ENTITY_COLORS[l.entityType] ?? "bg-slate-100 text-slate-700")}>
                      {l.entityType} #{l.entityId}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="text-xs font-mono text-muted-foreground">{l.action}</span>
                  </td>
                  <td className="px-4 py-2.5 max-w-[280px]">
                    <p className="text-xs text-foreground truncate">{l.description}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    {l.userName ? (
                      <div>
                        <p className="text-xs font-medium">{l.userName}</p>
                        <p className="text-[10px] text-muted-foreground capitalize">{l.userRole?.replace("_", " ")}</p>
                      </div>
                    ) : <span className="text-xs text-muted-foreground">System</span>}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Page {meta.page} of {meta.totalPages} ({meta.total} records)</span>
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
