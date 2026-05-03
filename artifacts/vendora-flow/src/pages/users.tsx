import { useState, useEffect } from "react";
import { Layout, PageHeader } from "@/components/layout";
import {
  useListUsers, useInviteUser, useUpdateUser, useDeleteUser
} from "@workspace/api-client-react";
import { useListDepartments } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  UserPlus, Search, Pencil, Trash2, ShieldCheck,
  Mail, User, Building2, CheckCircle2, XCircle, Clock,
  RefreshCw, Wifi,
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE_URL = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

const STATUS_CONFIG: Record<string, { label: string; icon: any; cls: string }> = {
  active: { label: "Active", icon: CheckCircle2, cls: "text-emerald-400 bg-emerald-500/15 border-emerald-500/25" },
  inactive: { label: "Inactive", icon: XCircle, cls: "text-white/40 bg-white/[0.06] border-white/[0.12]" },
  invited: { label: "Invited", icon: Clock, cls: "text-amber-400 bg-amber-500/15 border-amber-500/25" },
};

const DEFAULT_ROLE_COLORS: Record<string, string> = {
  super_admin: "text-purple-400 bg-purple-500/15 border-purple-500/25",
  ops_team: "text-blue-400 bg-blue-500/15 border-blue-500/25",
  legal: "text-indigo-400 bg-indigo-500/15 border-indigo-500/25",
  finance: "text-emerald-400 bg-emerald-500/15 border-emerald-500/25",
  security: "text-rose-400 bg-rose-500/15 border-rose-500/25",
  it: "text-cyan-400 bg-cyan-500/15 border-cyan-500/25",
  viewer: "text-white/40 bg-white/[0.06] border-white/[0.12]",
};

const ROLE_COLOR_CYCLE = [
  "text-violet-400 bg-violet-500/15 border-violet-500/25",
  "text-teal-400 bg-teal-500/15 border-teal-500/25",
  "text-orange-400 bg-orange-500/15 border-orange-500/25",
  "text-pink-400 bg-pink-500/15 border-pink-500/25",
  "text-lime-400 bg-lime-500/15 border-lime-500/25",
];

function getRoleColor(role: string, index: number): string {
  return DEFAULT_ROLE_COLORS[role] ?? ROLE_COLOR_CYCLE[index % ROLE_COLOR_CYCLE.length];
}

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [onlineFilter, setOnlineFilter] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editUser, setEditUser] = useState<any>(null);
  const [form, setForm] = useState({ name: "", email: "", role: "viewer", departmentId: "", tempPassword: "" });
  const [editForm, setEditForm] = useState<any>({});
  const [page, setPage] = useState(1);
  const [roles, setRoles] = useState<{ value: string; label: string }[]>([]);
  const [inviteResult, setInviteResult] = useState<{ success: boolean; message: string } | null>(null);
  const [onlineCount, setOnlineCount] = useState(0);

  const queryParams: any = { page, limit: 20, search: search || undefined, role: roleFilter || undefined };
  if (onlineFilter) queryParams.online = true;

  const { data, refetch } = useListUsers(queryParams, { query: { keepPreviousData: true } as any });
  const { data: depts } = useListDepartments({} as any);
  const inviteUser = useInviteUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();

  const users = data?.data ?? [];
  const meta = data?.meta;
  const deptList = Array.isArray(depts) ? (depts as any[]) : [];

  // Load dynamic roles from API
  useEffect(() => {
    const token = localStorage.getItem("vendora_access");
    fetch(`${BASE_URL}/api/roles`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : [])
      .then((list: any[]) => {
        setRoles(list.map((r: any) => ({ value: r.name, label: r.displayName })));
      })
      .catch(() => {
        setRoles([
          { value: "super_admin", label: "Super Admin" },
          { value: "ops_team", label: "Ops Team" },
          { value: "legal", label: "Legal" },
          { value: "finance", label: "Finance" },
          { value: "security", label: "Security" },
          { value: "it", label: "IT" },
          { value: "viewer", label: "Viewer" },
        ]);
      });
  }, []);

  // Fetch online count
  useEffect(() => {
    const token = localStorage.getItem("vendora_access");
    fetch(`${BASE_URL}/api/users/online-count`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : { count: 0 })
      .then(d => setOnlineCount(d.count ?? 0))
      .catch(() => {});
  }, []);

  // Set default role when roles load
  useEffect(() => {
    if (roles.length > 0 && form.role === "viewer") {
      setForm(f => ({ ...f, role: roles[roles.length - 1]?.value ?? "viewer" }));
    }
  }, [roles]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteResult(null);
    try {
      await inviteUser.mutateAsync({
        data: {
          name: form.name,
          email: form.email,
          role: form.role,
          departmentId: form.departmentId ? parseInt(form.departmentId) : undefined,
          tempPassword: form.tempPassword || undefined,
        } as any
      });
      setInviteOpen(false);
      setForm({ name: "", email: "", role: roles[roles.length - 1]?.value ?? "viewer", departmentId: "", tempPassword: "" });
      refetch();
    } catch (err: any) {
      setInviteResult({ success: false, message: err?.data?.detail ?? "Failed to invite user" });
    }
  };

  const handleEdit = (u: any) => {
    setEditUser(u);
    setEditForm({ role: u.role, departmentId: u.departmentId ?? "", status: u.status });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUser.mutateAsync({ id: editUser.id, data: { ...editForm, departmentId: editForm.departmentId ? parseInt(editForm.departmentId) : undefined } });
    setEditUser(null);
    refetch();
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Remove user "${name}"?`)) return;
    await deleteUser.mutateAsync({ id });
    refetch();
  };

  const initials = (name: string) => name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) ?? "U";
  const getRoleLabel = (role: string) => roles.find(r => r.value === role)?.label ?? role.replace(/_/g, " ");

  return (
    <Layout>
      <PageHeader
        title="User Management"
        subtitle="Invite, assign roles, and manage your team"
        action={
          <Button size="sm" className="gap-1.5" onClick={() => { setInviteResult(null); setInviteOpen(true); }}>
            <UserPlus className="w-3.5 h-3.5" /> Invite User
          </Button>
        }
      />

      <div className="p-6 space-y-4">
        {/* Filters */}
        <div className="flex gap-3 flex-wrap items-center">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or email..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              className="pl-9 h-9 text-sm"
            />
          </div>
          <select
            value={roleFilter}
            onChange={e => { setRoleFilter(e.target.value); setPage(1); }}
            className="h-9 text-sm border border-border rounded px-3 bg-background"
          >
            <option value="">All Roles</option>
            {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <button
            onClick={() => { setOnlineFilter(v => !v); setPage(1); }}
            className={cn(
              "flex items-center gap-1.5 h-9 px-3 rounded border text-sm font-medium transition-all",
              onlineFilter
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                : "border-border text-muted-foreground hover:text-foreground hover:bg-muted/30"
            )}
          >
            <span className={cn("w-2 h-2 rounded-full shrink-0", onlineFilter ? "bg-emerald-400" : "bg-muted-foreground/40")} />
            Online Only
          </button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-5 gap-3">
          {[
            { label: "Total Users", value: meta?.total ?? 0, icon: User, color: "text-indigo-400 bg-indigo-500/15" },
            { label: "Active", value: users.filter((u: any) => u.status === "active").length, icon: CheckCircle2, color: "text-emerald-400 bg-emerald-500/15" },
            { label: "Online Now", value: onlineCount, icon: Wifi, color: "text-emerald-400 bg-emerald-500/15" },
            { label: "Invited", value: users.filter((u: any) => u.status === "invited").length, icon: Mail, color: "text-amber-400 bg-amber-500/15" },
            { label: "Departments", value: deptList.length, icon: Building2, color: "text-blue-400 bg-blue-500/15" },
          ].map(stat => (
            <Card key={stat.label} className="border-border">
              <CardContent className="px-4 py-3 flex items-center gap-3">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", stat.color)}>
                  <stat.icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xl font-bold">{stat.value}</p>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Users table */}
        <Card className="border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">User</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Role</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Department</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Last Active</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-muted-foreground text-sm">No users found</td>
                  </tr>
                ) : users.map((u: any, idx: number) => {
                  const statusCfg = STATUS_CONFIG[u.status] ?? STATUS_CONFIG.inactive;
                  const StatusIcon = statusCfg.icon;
                  return (
                    <tr key={u.id} className="hover:bg-muted/20 transition-colors group">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            <Avatar className="w-8 h-8">
                              <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                                {initials(u.name)}
                              </AvatarFallback>
                            </Avatar>
                            {u.isOnline && (
                              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-background" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-foreground">{u.name}</p>
                            <p className="text-xs text-muted-foreground">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={cn("text-xs capitalize", getRoleColor(u.role, idx))}>
                          <ShieldCheck className="w-3 h-3 mr-1" />
                          {getRoleLabel(u.role)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {u.departmentName ?? <span className="italic">No dept.</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className={cn("inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border w-fit", statusCfg.cls)}>
                            <StatusIcon className="w-3 h-3" />
                            {statusCfg.label}
                          </span>
                          {u.isOnline && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Online
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {u.lastSeen ? relativeTime(u.lastSeen) : u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                          <button onClick={() => handleEdit(u)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground" title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(u.id, u.name)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-destructive" title="Remove">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border">
              <p className="text-xs text-muted-foreground">
                Page {meta.page} of {meta.totalPages} · {meta.total} users
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="h-7 text-xs" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                <Button size="sm" variant="outline" className="h-7 text-xs" disabled={page >= meta.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Invite User Dialog */}
      <Dialog open={inviteOpen} onOpenChange={v => { setInviteOpen(v); setInviteResult(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-primary" /> Invite New User
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleInvite} className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Full Name *</Label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Jane Smith" required />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Email Address *</Label>
                <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="jane@company.com" required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Role *</Label>
                <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  {roles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Department</Label>
                <select value={form.departmentId} onChange={e => setForm(f => ({ ...f, departmentId: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  <option value="">No department</option>
                  {deptList.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Temporary Password</Label>
                <Input
                  value={form.tempPassword}
                  onChange={e => setForm(f => ({ ...f, tempPassword: e.target.value }))}
                  placeholder="Leave blank to auto-generate"
                />
                <p className="text-[10px] text-muted-foreground">
                  A welcome email with login credentials will be sent if SMTP is configured under Settings → Email.
                </p>
              </div>
            </div>

            {inviteResult && (
              <div className={cn("px-3 py-2 rounded text-sm", inviteResult.success ? "bg-emerald-50 text-emerald-700" : "bg-destructive/10 text-destructive")}>
                {inviteResult.message}
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={inviteUser.isPending} className="gap-1.5">
                {inviteUser.isPending ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Inviting...</> : <><Mail className="w-3.5 h-3.5" /> Send Invite</>}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={!!editUser} onOpenChange={() => setEditUser(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
          </DialogHeader>
          {editUser && (
            <form onSubmit={handleUpdate} className="space-y-3 pt-1">
              <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                <div className="relative">
                  <Avatar className="w-9 h-9">
                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                      {initials(editUser.name)}
                    </AvatarFallback>
                  </Avatar>
                  {editUser.isOnline && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-background" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium">{editUser.name}</p>
                  <p className="text-xs text-muted-foreground">{editUser.email}</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Role</Label>
                <select value={editForm.role} onChange={e => setEditForm((f: any) => ({ ...f, role: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  {roles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Department</Label>
                <select value={editForm.departmentId ?? ""} onChange={e => setEditForm((f: any) => ({ ...f, departmentId: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  <option value="">No department</option>
                  {deptList.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Status</Label>
                <select value={editForm.status} onChange={e => setEditForm((f: any) => ({ ...f, status: e.target.value }))} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="invited">Invited</option>
                </select>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditUser(null)}>Cancel</Button>
                <Button type="submit" disabled={updateUser.isPending}>
                  {updateUser.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
