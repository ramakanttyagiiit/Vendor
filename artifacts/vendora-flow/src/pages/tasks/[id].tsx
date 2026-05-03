import { useState } from "react";
import { Link, useParams } from "wouter";
import { Layout, PageHeader } from "@/components/layout";
import {
  useGetTask, useApproveTask, useRejectTask,
  useListTaskComments, useCreateTaskComment, useListSubtasks, useGetTaskAudit
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  ArrowLeft, CheckCircle2, XCircle, Send, MessageSquare, Trash2,
  Clock, AlertTriangle, ChevronRight, User, ClipboardList, CheckCheck,
  History, PlusCircle, UploadCloud, CornerUpLeft, Lock, PenLine, Activity,
  ShieldCheck, BellRing,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/lib/auth";
import { useMutation, useQueryClient } from "@tanstack/react-query";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
const API = `${BASE}/api`;

async function apiFetch(path: string, options?: RequestInit) {
  const token = localStorage.getItem("vendora_access");
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...options?.headers },
  });
  if (!res.ok) throw new Error("API error");
  if (res.status === 204) return null;
  return res.json();
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-white/[0.07] text-white/45",
  pending_vendor: "bg-blue-500/15 text-blue-400",
  in_progress: "bg-cyan-500/15 text-cyan-400",
  pending_ops: "bg-amber-500/15 text-amber-400",
  ops_review: "bg-purple-500/15 text-purple-400",
  legal_review: "bg-violet-500/15 text-violet-400",
  approved: "bg-emerald-500/15 text-emerald-400",
  rejected: "bg-red-500/15 text-red-400",
  closed: "bg-white/[0.05] text-white/30",
  assigned: "bg-blue-500/15 text-blue-400",
};

const STATUS_LABELS: Record<string, string> = {
  pending_vendor: "Pending Vendor",
  pending_ops: "Pending Ops",
  ops_review: "Ops Review",
  legal_review: "Legal Review",
  approved: "Approved",
  closed: "Closed",
  rejected: "Rejected",
  draft: "Draft",
  in_progress: "In Progress",
  assigned: "Assigned",
};

const WORKFLOW_STEPS = [
  { key: "pending_vendor", label: "Pending Vendor", desc: "Vendor filling questionnaire" },
  { key: "pending_ops", label: "Pending Ops", desc: "Submitted, awaiting ops review" },
  { key: "ops_review", label: "Ops Review", desc: "Ops team reviewing" },
  { key: "legal_review", label: "Legal Review", desc: "Legal team reviewing" },
  { key: "approved", label: "Approved", desc: "All reviews complete" },
];

const STEP_ORDER: Record<string, number> = {
  pending_vendor: 0,
  pending_ops: 1,
  ops_review: 2,
  legal_review: 3,
  approved: 4,
  closed: 4,
};

const APPROVE_LABELS: Record<string, string> = {
  pending_ops: "Approve (Send to Ops Review)",
  ops_review: "Approve (Send to Legal)",
  legal_review: "Approve & Close (Finalize)",
};

const REJECT_LABELS: Record<string, string> = {
  pending_ops: "Send Back to Vendor",
  ops_review: "Reject",
  legal_review: "Reject",
};

const APPROVABLE = ["pending_ops", "ops_review", "legal_review"];

type AuditActionConfig = { Icon: React.ElementType; color: string; bg: string; label: string };
const AUDIT_ACTION_CONFIG: Record<string, AuditActionConfig> = {
  created:                  { Icon: PlusCircle,    color: "text-indigo-400",  bg: "bg-indigo-500/20",  label: "Created"           },
  submitted:                { Icon: UploadCloud,   color: "text-cyan-400",    bg: "bg-cyan-500/20",    label: "Submitted"         },
  approved_pending_ops:     { Icon: CheckCircle2,  color: "text-emerald-400", bg: "bg-emerald-500/20", label: "Approved → Ops"    },
  approved_ops_review:      { Icon: CheckCircle2,  color: "text-emerald-400", bg: "bg-emerald-500/20", label: "Approved → Legal"  },
  approved_legal_review:    { Icon: ShieldCheck,   color: "text-emerald-400", bg: "bg-emerald-500/20", label: "Fully Approved"    },
  rejected_to_vendor:       { Icon: CornerUpLeft,  color: "text-amber-400",   bg: "bg-amber-500/20",   label: "Sent Back"         },
  rejected:                 { Icon: XCircle,       color: "text-red-400",     bg: "bg-red-500/20",     label: "Rejected"          },
  closed:                   { Icon: Lock,          color: "text-slate-400",   bg: "bg-slate-500/20",   label: "Closed"            },
  auto_closed:              { Icon: Lock,          color: "text-slate-400",   bg: "bg-slate-500/20",   label: "Auto-Closed"       },
  updated:                  { Icon: PenLine,       color: "text-purple-400",  bg: "bg-purple-500/20",  label: "Updated"           },
  subtask_created:          { Icon: PlusCircle,    color: "text-violet-400",  bg: "bg-violet-500/20",  label: "Subtask Created"   },
  sla_warning:              { Icon: BellRing,      color: "text-amber-400",   bg: "bg-amber-500/20",   label: "SLA Warning"       },
  sla_breach:               { Icon: AlertTriangle, color: "text-red-400",     bg: "bg-red-500/20",     label: "SLA Breached"      },
  default:                  { Icon: Activity,      color: "text-slate-400",   bg: "bg-slate-500/20",   label: "Event"             },
};

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const taskId = parseInt(id!);
  const { user } = useAuthStore();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [closeSubOpen, setCloseSubOpen] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");

  const qc = useQueryClient();
  const { data: task, isLoading, refetch } = useGetTask(taskId, { query: { enabled: !!taskId } as any });
  const { data: comments, refetch: refetchComments } = useListTaskComments(taskId, { query: { enabled: !!taskId } as any });
  const { data: subtasks, refetch: refetchSubtasks } = useListSubtasks(taskId, { query: { enabled: !!taskId } as any });
  const { data: auditLogs } = useGetTaskAudit(taskId, { query: { enabled: !!taskId } as any });
  const approveMutation = useApproveTask();
  const rejectMutation = useRejectTask();
  const createComment = useCreateTaskComment();

  const deleteComment = useMutation({
    mutationFn: (cid: number) => apiFetch(`/tasks/${taskId}/comments/${cid}`, { method: "DELETE" }),
    onSuccess: () => refetchComments(),
  });

  const closeSubtask = useMutation({
    mutationFn: (subId: number) => apiFetch(`/tasks/${subId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "closed" }),
    }),
    onSuccess: () => { refetchSubtasks(); refetch(); setCloseSubOpen(null); },
  });

  const handleApprove = async () => {
    await approveMutation.mutateAsync({ id: taskId, data: {} });
    refetch();
  };

  const handleReject = async () => {
    await rejectMutation.mutateAsync({ id: taskId, data: { reason } });
    setRejectOpen(false);
    setReason("");
    refetch();
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    await createComment.mutateAsync({ id: taskId, data: { content: comment, mentions: [] } });
    setComment("");
    refetchComments();
  };

  if (isLoading) return <Layout><div className="p-6 text-sm text-muted-foreground">Loading...</div></Layout>;
  if (!task) return <Layout><div className="p-6 text-sm text-muted-foreground">Task not found</div></Layout>;

  const canApprove = APPROVABLE.includes(task.status);
  const canReject = APPROVABLE.includes(task.status);
  const currentStep = STEP_ORDER[task.status] ?? -1;
  const isRejected = task.status === "rejected";
  const isClosed = task.status === "closed";

  const slaHours = task.slaRemainingHours;
  const slaWarning = slaHours != null && slaHours > 0 && slaHours < 48;
  const slaUrgent = slaHours != null && slaHours > 0 && slaHours < 12;

  return (
    <Layout>
      <PageHeader
        title={task.title}
        subtitle={task.taskId}
        action={
          <div className="flex gap-2">
            <Link href="/tasks">
              <Button variant="outline" size="sm" className="gap-1.5">
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </Button>
            </Link>
            {canApprove && (
              <Button
                size="sm"
                onClick={handleApprove}
                disabled={approveMutation.isPending}
                className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {APPROVE_LABELS[task.status] ?? "Approve"}
              </Button>
            )}
            {canReject && (
              <Button size="sm" variant="destructive" onClick={() => setRejectOpen(true)} className="gap-1.5">
                <XCircle className="w-3.5 h-3.5" />
                {REJECT_LABELS[task.status] ?? "Reject"}
              </Button>
            )}
          </div>
        }
      />

      <div className="p-6 space-y-5">

        {/* Workflow Stepper */}
        {!isRejected && !task.parentTaskId && (
          <div className="border border-border rounded-xl p-4 bg-muted/10">
            <div className="flex items-center gap-0">
              {WORKFLOW_STEPS.map((step, i) => {
                const stepState =
                  i < currentStep ? "done"
                  : i === currentStep ? "active"
                  : "future";
                return (
                  <div key={step.key} className="flex items-center flex-1 min-w-0">
                    <div className="flex flex-col items-center text-center flex-shrink-0 w-24">
                      <div className={cn(
                        "w-7 h-7 rounded-full flex items-center justify-center border-2 transition-all",
                        stepState === "done" && "bg-emerald-500 border-emerald-500 text-white",
                        stepState === "active" && "bg-primary border-primary text-white shadow-lg shadow-primary/30",
                        stepState === "future" && "bg-muted/30 border-border text-muted-foreground",
                      )}>
                        {stepState === "done"
                          ? <CheckCheck className="w-3.5 h-3.5" />
                          : <span className="text-[10px] font-bold">{i + 1}</span>
                        }
                      </div>
                      <p className={cn(
                        "text-[10px] font-medium mt-1 leading-tight",
                        stepState === "done" && "text-emerald-400",
                        stepState === "active" && "text-primary",
                        stepState === "future" && "text-muted-foreground/50",
                      )}>{step.label}</p>
                      <p className={cn(
                        "text-[9px] leading-tight hidden sm:block",
                        stepState === "future" ? "text-muted-foreground/30" : "text-muted-foreground/60",
                      )}>{step.desc}</p>
                    </div>
                    {i < WORKFLOW_STEPS.length - 1 && (
                      <div className={cn(
                        "flex-1 h-0.5 mx-1",
                        i < currentStep ? "bg-emerald-500/50" : "bg-border",
                      )} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Status / Priority / SLA row */}
        <div className="flex flex-wrap items-center gap-3">
          <span className={cn("px-2.5 py-1 rounded text-xs font-semibold", STATUS_COLORS[task.status] ?? "bg-slate-100 text-slate-700")}>
            {STATUS_LABELS[task.status] ?? task.status.replace(/_/g, " ")}
          </span>
          <span className={cn("text-xs capitalize font-medium", {
            low: "text-white/35", medium: "text-amber-400",
            high: "text-orange-400", critical: "text-red-400",
          }[task.priority])}>
            {task.priority} priority
          </span>
          {task.slaBreached && (
            <span className="text-xs text-red-400 font-medium bg-red-500/15 px-2 py-0.5 rounded flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> SLA Breached
            </span>
          )}
          {!task.slaBreached && slaWarning && slaHours != null && (
            <span className={cn(
              "text-xs font-medium px-2 py-0.5 rounded flex items-center gap-1",
              slaUrgent ? "text-red-400 bg-red-500/10" : "text-amber-400 bg-amber-500/10",
            )}>
              <Clock className="w-3 h-3" />
              {slaHours < 24 ? `${Math.round(slaHours)}h` : `${Math.round(slaHours / 24)}d`} remaining
            </span>
          )}
          {task.dueDate && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" /> Due: {new Date(task.dueDate).toLocaleDateString()}
            </span>
          )}
        </div>

        {task.description && <p className="text-sm text-muted-foreground">{task.description}</p>}

        {/* Metadata grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ["Assigned by", task.assignedByName ?? "—"],
            ["Current Assignee", task.assigneeName ?? "—"],
            ["Department", task.departmentName ?? "—"],
            ["Vendors", task.vendorNames?.join(", ") || "—"],
            ["Form", task.formName ?? "—"],
            ["Task ID", task.taskId],
          ].map(([label, value]) => (
            <div key={label} className="bg-muted/30 rounded-lg px-3 py-2">
              <p className="text-[10px] text-muted-foreground">{label}</p>
              <p className="text-xs font-medium text-foreground mt-0.5 truncate">{value}</p>
            </div>
          ))}
        </div>

        {/* Rejection banner */}
        {task.rejectionReason && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg px-4 py-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-amber-400 font-semibold mb-0.5">
                  {task.status === "pending_vendor" ? "Sent Back to Vendor — please review and resubmit" : "Rejection Reason"}
                </p>
                <p className="text-sm text-amber-400/80">{task.rejectionReason}</p>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <Tabs defaultValue="formdata">
          <TabsList className="text-xs h-8">
            <TabsTrigger value="formdata">
              <ClipboardList className="w-3 h-3 mr-1" />
              Questionnaire {task.formData ? "✓" : ""}
            </TabsTrigger>
            <TabsTrigger value="subtasks">
              Subtasks ({(subtasks as any[])?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="comments">
              <MessageSquare className="w-3 h-3 mr-1" />
              Comments ({(comments as any[])?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="audit">
              <History className="w-3 h-3 mr-1" />
              Audit Log ({(auditLogs as any[])?.length ?? 0})
            </TabsTrigger>
          </TabsList>

          {/* Questionnaire / Form Data Tab */}
          <TabsContent value="formdata" className="mt-3">
            {!task.formData ? (
              <div className="py-10 text-center border border-dashed border-border rounded-xl">
                <ClipboardList className="w-8 h-8 text-muted-foreground/20 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  {task.status === "pending_vendor"
                    ? "Vendor has not submitted the questionnaire yet"
                    : "No form data available"}
                </p>
              </div>
            ) : (
              <div className="border border-border rounded-xl overflow-hidden">
                <div className="bg-muted/30 px-4 py-2.5 border-b border-border">
                  <p className="text-xs font-semibold text-foreground">{task.formName ?? "Questionnaire Responses"}</p>
                </div>
                <div className="divide-y divide-border">
                  {task.formFields && task.formFields.length > 0 ? (
                    task.formFields
                      .slice()
                      .sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))
                      .map((field: any) => {
                        const val = task.formData?.[field.id];
                        return (
                          <div key={field.id} className="px-4 py-3 grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-medium">{field.label}</p>
                              {field.required && <span className="text-[9px] text-muted-foreground/50">Required</span>}
                            </div>
                            <div>
                              {val !== undefined && val !== "" ? (
                                <p className="text-sm text-foreground break-words">{String(val)}</p>
                              ) : (
                                <p className="text-sm text-muted-foreground/50 italic">Not answered</p>
                              )}
                            </div>
                          </div>
                        );
                      })
                  ) : (
                    Object.entries(task.formData).map(([key, val]) => (
                      <div key={key} className="px-4 py-3 grid grid-cols-2 gap-4">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-medium">
                          {key.replace(/_/g, " ").replace(/([A-Z])/g, " $1").trim()}
                        </p>
                        <p className="text-sm text-foreground break-words">{String(val)}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          {/* Subtasks Tab */}
          <TabsContent value="subtasks" className="mt-3">
            {((subtasks as any[]) ?? []).length === 0 ? (
              <div className="py-10 text-center border border-dashed border-border rounded-xl">
                <CheckCheck className="w-8 h-8 text-muted-foreground/20 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Subtasks are created when the task is fully approved</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Legal, Security, IT, and Finance reviews will appear here</p>
              </div>
            ) : (
              <div className="border border-border rounded-xl overflow-hidden">
                <div className="bg-muted/30 px-4 py-2 border-b border-border">
                  <p className="text-xs font-semibold text-foreground">Department Review Subtasks</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Close each subtask when the department review is complete</p>
                </div>
                <div className="divide-y divide-border">
                  {((subtasks as any[]) ?? []).map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between px-4 py-3 hover:bg-muted/10 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-2 h-2 rounded-full shrink-0",
                          s.status === "closed" ? "bg-emerald-500" : "bg-amber-400",
                        )} />
                        <div>
                          <p className="text-sm font-medium">{s.title}</p>
                          <p className="text-xs text-muted-foreground">{s.departmentName ?? s.taskId}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={cn("text-xs px-1.5 py-0.5 rounded capitalize", STATUS_COLORS[s.status] ?? "")}>
                          {STATUS_LABELS[s.status] ?? s.status.replace(/_/g, " ")}
                        </span>
                        {s.status !== "closed" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-6 text-[10px] gap-1 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10"
                            onClick={() => setCloseSubOpen(s.id)}
                          >
                            <CheckCheck className="w-3 h-3" /> Mark Closed
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          {/* Comments Tab */}
          <TabsContent value="comments" className="mt-3 space-y-3">
            <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
              {((comments as any[]) ?? []).length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="w-6 h-6 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No comments yet — start the conversation</p>
                </div>
              ) : ((comments as any[]) ?? []).map((c: any) => (
                <div key={c.id} className="flex gap-2.5 group hover:bg-muted/10 rounded-lg px-2 py-2 transition-colors">
                  <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold shrink-0">
                    {c.userName?.charAt(0) ?? "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">{c.userName}</span>
                      <span className="text-[10px] text-muted-foreground/60 capitalize">{c.userRole?.replace(/_/g, " ")}</span>
                      <span className="text-[10px] text-muted-foreground/50 ml-auto" title={new Date(c.createdAt).toLocaleString()}>
                        {relativeTime(c.createdAt)}
                      </span>
                      {(c.userId === user?.id || user?.role === "super_admin") && (
                        <button
                          onClick={() => deleteComment.mutate(c.id)}
                          disabled={deleteComment.isPending}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground/40 hover:text-red-400 p-0.5 rounded"
                          title="Delete comment"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-foreground mt-0.5 leading-relaxed">{c.content}</p>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleComment} className="flex gap-2 pt-1 border-t border-border">
              <Input
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 h-8 text-sm"
              />
              <Button type="submit" size="sm" disabled={createComment.isPending || !comment.trim()} className="gap-1.5">
                <Send className="w-3 h-3" /> Post
              </Button>
            </form>
          </TabsContent>

          {/* Audit Log Tab */}
          <TabsContent value="audit" className="mt-3">
            {((auditLogs as any[]) ?? []).length === 0 ? (
              <div className="py-10 text-center border border-dashed border-border rounded-xl">
                <History className="w-8 h-8 text-muted-foreground/20 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No audit events recorded yet</p>
              </div>
            ) : (
              <div className="relative pl-7 max-h-[440px] overflow-y-auto pr-1 space-y-0">
                <div className="absolute left-[13px] top-3 bottom-3 w-px bg-border/60" />
                {((auditLogs as any[]) ?? []).map((l: any) => {
                  const cfg: AuditActionConfig = AUDIT_ACTION_CONFIG[l.action as string] ?? AUDIT_ACTION_CONFIG.default;
                  const IconComp = cfg.Icon;
                  return (
                    <div key={l.id} className="relative flex gap-3 pb-3 last:pb-0">
                      <div className={cn(
                        "absolute left-[-20px] w-6 h-6 rounded-full flex items-center justify-center shrink-0 z-10 border-2 border-background",
                        cfg.bg,
                      )}>
                        <IconComp className={cn("w-3 h-3", cfg.color)} />
                      </div>
                      <div className="flex-1 min-w-0 bg-muted/20 rounded-lg px-3 py-2.5 hover:bg-muted/30 transition-colors">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2 min-w-0 flex-wrap">
                            <span className={cn("text-[10px] font-bold uppercase tracking-wider", cfg.color)}>
                              {cfg.label}
                            </span>
                            {l.userName ? (
                              <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                <span className={cn(
                                  "w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold shrink-0",
                                  cfg.bg, cfg.color,
                                )}>
                                  {(l.userName as string).charAt(0).toUpperCase()}
                                </span>
                                {l.userName}
                                {l.userRole && (
                                  <span className="text-muted-foreground/50">
                                    · {(l.userRole as string).replace(/_/g, " ")}
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-[10px] text-muted-foreground/50 italic">System</span>
                            )}
                          </div>
                          <span
                            className="text-[10px] text-muted-foreground/50 shrink-0 cursor-default whitespace-nowrap"
                            title={new Date(l.createdAt as string).toLocaleString()}
                          >
                            {relativeTime(l.createdAt as string)}
                          </span>
                        </div>
                        <p className="text-xs text-foreground/75 leading-relaxed">{l.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Reject / Send Back to Vendor Dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {task.status === "pending_ops" ? "Send Back to Vendor" : "Reject Task"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {task.status === "pending_ops" && (
              <p className="text-sm text-muted-foreground">
                The vendor will be notified to review the feedback and resubmit the questionnaire.
              </p>
            )}
            <Label className="text-sm">
              {task.status === "pending_ops" ? "Feedback for vendor *" : "Reason for rejection *"}
            </Label>
            <Textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder={task.status === "pending_ops"
                ? "Describe what the vendor needs to correct or provide..."
                : "Provide reason for rejection..."}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejectOpen(false); setReason(""); }}>Cancel</Button>
            <Button
              variant={task.status === "pending_ops" ? "default" : "destructive"}
              onClick={handleReject}
              disabled={!reason || rejectMutation.isPending}
            >
              {task.status === "pending_ops" ? "Send Back to Vendor" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close Subtask Confirm Dialog */}
      <Dialog open={closeSubOpen !== null} onOpenChange={() => setCloseSubOpen(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Close Subtask</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            Mark this subtask as closed. When all department subtasks are closed, the main task will be automatically closed.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseSubOpen(null)}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => closeSubOpen && closeSubtask.mutate(closeSubOpen)}
              disabled={closeSubtask.isPending}
            >
              <CheckCheck className="w-3.5 h-3.5 mr-1.5" /> Close Subtask
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
