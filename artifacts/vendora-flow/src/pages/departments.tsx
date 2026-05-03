import { useState } from "react";
import { Layout, PageHeader } from "@/components/layout";
import { useListDepartments, useCreateDepartment, useUpdateDepartment, useDeleteDepartment, useListUsers } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, Users } from "lucide-react";

export default function DepartmentsPage() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: "", headId: "" });

  const { data: depts, isLoading, refetch } = useListDepartments();
  const { data: usersData } = useListUsers({ limit: 100 });
  const createDept = useCreateDepartment();
  const updateDept = useUpdateDepartment();
  const deleteDept = useDeleteDepartment();

  const departments = (depts as any[]) ?? [];
  const users = usersData?.data ?? [];

  const openCreate = () => { setEditing(null); setForm({ name: "", headId: "" }); setOpen(true); };
  const openEdit = (d: any) => { setEditing(d); setForm({ name: d.name, headId: d.headId?.toString() ?? "" }); setOpen(true); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = { name: form.name, ...(form.headId ? { headId: parseInt(form.headId) } : {}) };
    if (editing) {
      await updateDept.mutateAsync({ id: editing.id, data });
    } else {
      await createDept.mutateAsync({ data });
    }
    setOpen(false);
    refetch();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this department?")) return;
    await deleteDept.mutateAsync({ id });
    refetch();
  };

  return (
    <Layout>
      <PageHeader
        title="Departments"
        subtitle={`${departments.length} departments`}
        action={
          <Button size="sm" onClick={openCreate} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Department
          </Button>
        }
      />

      <div className="p-6">
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="border border-border rounded-lg p-4 animate-pulse">
                <div className="h-4 bg-muted rounded w-1/2 mb-2" />
                <div className="h-3 bg-muted rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : departments.length === 0 ? (
          <div className="border border-border rounded-lg p-12 text-center">
            <Users className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground mb-3">No departments yet</p>
            <Button size="sm" onClick={openCreate} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Create First
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {departments.map((d: any) => (
              <div key={d.id} className="border border-border rounded-lg p-4 hover:border-primary/30 transition-colors group">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{d.name}</h3>
                    {d.headName && <p className="text-xs text-muted-foreground mt-0.5">Head: {d.headName}</p>}
                    <p className="text-xs text-muted-foreground mt-1">
                      <span className="font-medium text-foreground">{d.memberCount}</span> members
                    </p>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => openEdit(d)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDelete(d.id)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Department" : "New Department"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Department Name *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Department Head</Label>
              <select
                value={form.headId}
                onChange={e => setForm(f => ({ ...f, headId: e.target.value }))}
                className="w-full h-9 text-sm border border-border rounded px-2 bg-background"
              >
                <option value="">None</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit">{editing ? "Update" : "Create"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
