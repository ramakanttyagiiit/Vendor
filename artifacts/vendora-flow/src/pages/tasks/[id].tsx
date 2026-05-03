import { useState } from "react";
import { Link, useParams } from "wouter";
import { Layout, PageHeader } from "@/components/layout";
import {
  useGetTask, useApproveTask, useRejectTask, useSubmitTask,
  useListTaskComments, useCreateTaskComment, useListSubtasks, useGetTaskAudit
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ArrowLeft, CheckCircle2, XCircle, Send, MessageSquare, Trash2 } from "lucide-react";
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
  assigned: "bg-blue-500/15 text-blue-400",
  in_progress: "bg-cyan-500/15 text-cyan-400",
  submitted: "bg-amber-500/15 text-amber-400",
  ops_review: "bg-purple-500/15 text-purple-400",
  legal_review: "bg-violet-500/15 text-violet-400",
  approved: "bg-emerald-500/15 text-emerald-400",
  rejected: "bg-red-500/15 text-red-400",
  closed: "bg-white/[0.05] text-white/30",
};

const APPROVABLE = ["submitted", "ops_review", "legal_review"];

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const taskId = parseInt(id!);
  const { user } = useAuthStore();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");

  const qc = useQueryClient();
  const { data: task, isLoading, refetch } = useGetTask(taskId, { query: { enabled: !!taskId } as any });
  const { data: comments, refetch: refetchComments } = useListTaskComments(taskId, { query: { enabled: !!taskId } as any });
  const { data: subtasks } = useListSubtasks(taskId, { query: { enabled: !!taskId } as any });
  const { data: auditLogs } = useGetTaskAudit(taskId, { query: { enabled: !!taskId } as any });
  const approveMutation = useApproveTask();
  const rejectMutation = useRejectTask();
  const createComment = useCreateTaskComment();

  const deleteComment = useMutation({
    mutationFn: (cid: number) => apiFetch(`/tasks/${taskId}/comments/${cid}`, { method: "DELETE" }),
    onSuccess: () => refetchComments(),
  });

  const handleApprove = async () => {
    await approveMutation.mutateAsync({ id: taskId, data: {} });
    refetch();
  };

  const handleReject = async () => {
    await rejectMutation.mutateAsync({ id: taskId, data: { reason } });
    setRejectOpen(false);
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
              <Button size="sm" onClick={handleApprove} disabled={approveMutation.isPending} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
                <CheckCircle2 className="w-3.5 h-3.5" /> Approve
              </Button>
            )}
            {canReject && (
              <Button size="sm" variant="destructive" onClick={() => setRejectOpen(true)} className="gap-1.5">
                <XCircle className="w-3.5 h-3.5" /> Reject
              </Button>
            )}
          </div>
        }
      />

      <div className="p-6 space-y-4">
        {/* Status banner */}
        <div className="flex items-center gap-3">
          <span className={cn("px-2.5 py-1 rounded text-xs font-semibold capitalize", STATUS_COLORS[task.status] ?? "bg-slate-100 text-slate-700")}>
            {task.status.replace("_", " ")}
          </span>
          <span className={cn("text-xs capitalize font-medium", { low: "text-white/35", medium: "text-amber-400", high: "text-orange-400", critical: "text-red-400" }[task.priority])}>
            {task.priority} priority
          </span>
          {task.slaBreached && <span className="text-xs text-red-400 font-medium bg-red-500/15 px-2 py-0.5 rounded">SLA Breached</span>}
          {task.dueDate && <span className="text-xs text-muted-foreground">Due: {new Date(task.dueDate).toLocaleDateString()}</span>}
        </div>

        {task.description && <p className="text-sm text-muted-foreground">{task.description}</p>}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ["Assigned by", task.assignedByName ?? "—"],
            ["Department", task.departmentName ?? "—"],
            ["Vendors", task.vendorNames?.join(", ") || "—"],
            ["Form", task.formName ?? "—"],
          ].map(([label, value]) => (
            <div key={label} className="bg-muted/30 rounded-lg px-3 py-2">
              <p className="text-[10px] text-muted-foreground">{label}</p>
              <p className="text-xs font-medium text-foreground mt-0.5 truncate">{value}</p>
            </div>
          ))}
        </div>

        {task.rejectionReason && (
          <div className="bg-red-500/10 border border-red-500/20 rounded px-3 py-2">
            <p className="text-xs text-red-400 font-medium">Rejection reason:</p>
            <p className="text-sm text-red-400/80 mt-0.5">{task.rejectionReason}</p>
          </div>
        )}

        <Tabs defaultValue="comments">
          <TabsList className="text-xs h-8">
            <TabsTrigger value="comments">Comments ({(comments as any[])?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="subtasks">Subtasks ({(subtasks as any[])?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="audit">Audit Log</TabsTrigger>
            {task.formData && <TabsTrigger value="formdata">Form Data</TabsTrigger>}
          </TabsList>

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

          <TabsContent value="subtasks" className="mt-3">
            {((subtasks as any[]) ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No subtasks</p>
            ) : (
              <div className="border border-border rounded-lg divide-y divide-border">
                {((subtasks as any[]) ?? []).map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between px-4 py-2.5">
                    <div>
                      <p className="text-sm font-medium">{s.title}</p>
                      <p className="text-xs text-muted-foreground">{s.departmentName ?? s.taskId}</p>
                    </div>
                    <span className={cn("text-xs px-1.5 py-0.5 rounded capitalize", STATUS_COLORS[s.status])}>
                      {s.status.replace("_", " ")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="audit" className="mt-3">
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {((auditLogs as any[]) ?? []).map((l: any) => (
                <div key={l.id} className="flex items-start gap-3 px-2 py-1.5 rounded hover:bg-muted/20">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                  <div>
                    <p className="text-xs text-foreground">{l.description}</p>
                    <p className="text-[10px] text-muted-foreground">{l.userName ?? "System"} · {new Date(l.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          {task.formData && (
            <TabsContent value="formdata" className="mt-3">
              <div className="bg-muted/30 rounded-lg p-3">
                <pre className="text-xs text-foreground overflow-x-auto">{JSON.stringify(task.formData, null, 2)}</pre>
              </div>
            </TabsContent>
          )}
        </Tabs>
      </div>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject Task</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Label className="text-sm">Reason *</Label>
            <Textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleReject} disabled={!reason || rejectMutation.isPending}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
