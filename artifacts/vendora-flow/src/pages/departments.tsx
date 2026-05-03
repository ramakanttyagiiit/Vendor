import { useState } from "react";
import { Layout, PageHeader } from "@/components/layout";
import { useListDepartments, useCreateDepartment, useUpdateDepartment, useDeleteDepartment, useListUsers } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Users, UserPlus, UserMinus, Crown } from "lucide-react";
import { useAuthStore } from "@/lib/auth";
import { cn } from "@/lib/utils";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

async function apiFetch(path: string, opts?: RequestInit) {
  const token = localStorage.getItem("vendora_access");
  const res = await fetch(`${BASE}/api${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(opts?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(await res.text());
  if (res.status === 204) return null;
  return res.json();
}

const ROLE_COLORS: Record<string, string> = {
  super_admin: "bg-purple-500/15 text-purple-400 border-purple-500/25",
  ops_team:    "bg-blue-500/15 text-blue-400 border-blue-500/25",
  legal:       "bg-indigo-500/15 text-indigo-400 border-indigo-500/25",
  finance:     "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
  security:    "bg-rose-500/15 text-rose-400 border-rose-500/25",
  it:          "bg-cyan-500/15 text-cyan-400 border-cyan-500/25",
  viewer:      "bg-muted/50 text-muted-foreground border-border",
};

export default function DepartmentsPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === "super_admin";

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: "", headId: "" });

  const [membersModal, setMembersModal] = useState<{ open: boolean; dept: any | null }>({ open: false, dept: null });
  const [membersList, setMembersList] = useState<any[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [addUserId, setAddUserId] = useState("");
  const [memberErr, setMemberErr] = useState("");

  const { data: depts, isLoading, refetch } = useListDepartments();
  const { data: usersData } = useListUsers({ limit: 200 } as any);
  const createDept = useCreateDepartment();
  const updateDept = useUpdateDepartment();
  const deleteDept = useDeleteDepartment();

  const departments = Array.isArray(depts) ? (depts as any[]) : [];
  const allUsers = (usersData as any)?.data ?? [];

  const openCreate = () => { setEditing(null); setForm({ name: "", headId: "" }); setOpen(true); };
  const openEdit = (d: any) => { setEditing(d); setForm({ name: d.name, headId: d.headId?.toString() ?? "" }); setOpen(true); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = { name: form.name, ...(form.headId ? { headId: parseInt(form.headId) } : {}) };
    if (editing) await updateDept.mutateAsync({ id: editing.id, data });
    else await createDept.mutateAsync({ data });
    setOpen(false);
    refetch();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this department? Members will be unassigned.")) return;
    await deleteDept.mutateAsync({ id });
    refetch();
  };

  const openMembers = async (dept: any) => {
    setMembersModal({ open: true, dept });
    setMembersLoading(true);
    setAddUserId("");
    setMemberErr("");
    try {
      const list = await apiFetch(`/departments/${dept.id}/members`);
      setMembersList(Array.isArray(list) ? list : []);
    } catch { setMembersList([]); }
    finally { setMembersLoading(false); }
  };

  const handleAddMember = async () => {
    if (!addUserId || !membersModal.dept) return;
    setMemberErr("");
    try {
      await apiFetch(`/departments/${membersModal.dept.id}/members`, {
        method: "POST", body: JSON.stringify({ userId: parseInt(addUserId) }),
      });
      const list = await apiFetch(`/departments/${membersModal.dept.id}/members`);
      setMembersList(Array.isArray(list) ? list : []);
      setAddUserId("");
      refetch();
    } catch (err: any) { setMemberErr("Failed to add member"); }
  };

  const handleRemoveMember = async (userId: number) => {
    if (!membersModal.dept || !confirm("Remove this user from the department?")) return;
    try {
      await apiFetch(`/departments/${membersModal.dept.id}/members/${userId}`, { method: "DELETE" });
      setMembersList(m => m.filter(u => u.id !== userId));
      refetch();
    } catch { setMemberErr("Failed to remove member"); }
  };

  const availableToAdd = allUsers.filter((u: any) => !membersList.some((m: any) => m.id === u.id));
  const initials = (name: string) => name?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) ?? "?";

  return (
    <Layout>
      <PageHeader
        title="Departments"
        subtitle={`${departments.length} department${departments.length !== 1 ? "s" : ""}`}
        action={isAdmin ? (
          <Button size="sm" onClick={openCreate} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Department
          </Button>
        ) : undefined}
      />

      <div className="p-6">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="border border-border rounded-xl p-5 animate-pulse">
                <div className="h-4 bg-muted rounded w-1/2 mb-3" /><div className="h-3 bg-muted rounded w-1/3 mb-2" /><div className="h-3 bg-muted rounded w-1/4" />
              </div>
            ))}
          </div>
        ) : departments.length === 0 ? (
          <div className="border border-border rounded-xl p-16 text-center">
            <div className="w-14 h-14 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <Users className="w-7 h-7 text-muted-foreground/40" />
            </div>
            <p className="text-sm font-medium text-muted-foreground mb-1">No departments yet</p>
            <p className="text-xs text-muted-foreground/60 mb-4">Create departments to organise your team</p>
            {isAdmin && <Button size="sm" onClick={openCreate} className="gap-1.5"><Plus className="w-3.5 h-3.5" /> Create First</Button>}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((d: any) => (
              <div key={d.id} className="border border-border rounded-xl p-5 hover:border-primary/30 transition-colors group bg-card">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold">{d.name}</h3>
                      {d.headName && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                          <Crown className="w-2.5 h-2.5 text-amber-400" />{d.headName}
                        </div>
                      )}
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEdit(d)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(d.id)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-destructive" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/50">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-1.5">
                      {Array.from({ length: Math.min(d.memberCount, 4) }).map((_, i) => (
                        <div key={i} className="w-6 h-6 rounded-full bg-primary/15 border-2 border-background flex items-center justify-center text-[9px] font-bold text-primary">
                          {String.fromCharCode(65 + i)}
                        </div>
                      ))}
                      {d.memberCount > 4 && (
                        <div className="w-6 h-6 rounded-full bg-muted border-2 border-background flex items-center justify-center text-[9px] text-muted-foreground font-bold">
                          +{d.memberCount - 4}
                        </div>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">{d.memberCount} member{d.memberCount !== 1 ? "s" : ""}</span>
                  </div>
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => openMembers(d)}>
                    <Users className="w-3 h-3" /> Manage
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editing ? "Edit Department" : "New Department"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Department Name *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required placeholder="e.g. Legal" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Department Head</Label>
              <select value={form.headId} onChange={e => setForm(f => ({ ...f, headId: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                <option value="">None</option>
                {allUsers.map((u: any) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit">{editing ? "Update" : "Create"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Members Dialog */}
      <Dialog open={membersModal.open} onOpenChange={v => setMembersModal(m => ({ ...m, open: v }))}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              {membersModal.dept?.name} — Members
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {isAdmin && (
              <div className="space-y-2">
                <Label className="text-xs">Add user to department</Label>
                <div className="flex gap-2">
                  <select value={addUserId} onChange={e => setAddUserId(e.target.value)} className="flex-1 h-9 text-sm border border-border rounded px-2 bg-background">
                    <option value="">Select user to add...</option>
                    {availableToAdd.map((u: any) => <option key={u.id} value={u.id}>{u.name} — {u.email}</option>)}
                  </select>
                  <Button size="sm" className="gap-1.5 h-9 shrink-0" onClick={handleAddMember} disabled={!addUserId}>
                    <UserPlus className="w-3.5 h-3.5" /> Add
                  </Button>
                </div>
                {memberErr && <p className="text-xs text-destructive">{memberErr}</p>}
              </div>
            )}
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">
                Current members ({membersList.length})
              </p>
              {membersLoading ? (
                <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-12 bg-muted/30 rounded-lg animate-pulse" />)}</div>
              ) : membersList.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No members yet.{isAdmin ? " Use the field above to add users." : ""}
                </div>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {membersList.map(u => (
                    <div key={u.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/20 border border-border/50 group">
                      <Avatar className="w-8 h-8 shrink-0">
                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">{initials(u.name)}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{u.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                      </div>
                      <Badge variant="outline" className={cn("text-[10px] capitalize shrink-0", ROLE_COLORS[u.role] ?? ROLE_COLORS.viewer)}>
                        {u.role.replace(/_/g, " ")}
                      </Badge>
                      {isAdmin && (
                        <button onClick={() => handleRemoveMember(u.id)} className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all" title="Remove">
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMembersModal(m => ({ ...m, open: false }))}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
