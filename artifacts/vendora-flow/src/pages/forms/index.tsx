import { useState } from "react";
import { Link } from "wouter";
import { Layout, PageHeader } from "@/components/layout";
import { useListForms, useDeleteForm } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, FileText, Trash2, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Pagination } from "@/components/pagination";

export default function FormsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading, refetch } = useListForms({
    page, limit: 20,
    ...(search ? { search } : {}),
  });
  const deleteForm = useDeleteForm();

  const forms = data?.data ?? [];
  const meta = data?.meta;

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this form?")) return;
    await deleteForm.mutateAsync({ id });
    refetch();
  };

  return (
    <Layout>
      <PageHeader
        title="Forms"
        subtitle="Dynamic form templates"
        action={
          <Link href="/forms/new">
            <Button size="sm" className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> New Form
            </Button>
          </Link>
        }
      />

      <div className="p-6 space-y-4">
        <div className="relative max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search forms..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="pl-8 h-8 text-sm"
          />
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="border border-border rounded-lg p-4 animate-pulse">
                <div className="h-4 bg-muted rounded w-2/3 mb-2" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : forms.length === 0 ? (
          <div className="border border-border rounded-lg p-12 text-center">
            <FileText className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No forms yet</p>
            <Link href="/forms/new">
              <Button variant="outline" size="sm" className="mt-3 gap-1.5">
                <Plus className="w-3.5 h-3.5" /> Create first form
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {forms.map(f => (
              <div key={f.id} className="border border-border rounded-lg p-4 hover:border-primary/30 transition-colors group">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
                    <span className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded font-medium",
                      f.isPublished ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400"
                    )}>
                      {f.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">v{f.version}</span>
                </div>
                <h3 className="text-sm font-medium text-foreground mb-1 truncate">{f.name}</h3>
                {f.description && <p className="text-xs text-muted-foreground truncate mb-2">{f.description}</p>}
                <p className="text-xs text-muted-foreground mb-3">{(f.fields as any[])?.length ?? 0} fields · {f.templateType}</p>
                <div className="flex items-center justify-between">
                  <Link href={`/forms/${f.id}`}>
                    <a className="text-xs text-primary hover:underline flex items-center gap-0.5">
                      Edit <ChevronRight className="w-3 h-3" />
                    </a>
                  </Link>
                  <button
                    onClick={() => handleDelete(f.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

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
