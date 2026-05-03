import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Layout, PageHeader } from "@/components/layout";
import { useListVendors } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Building2, Plus, Search, ChevronRight, Trash2,
  CheckSquare, BookmarkPlus, Bookmark, X, ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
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
  approved: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
  pending: "bg-amber-500/15 text-amber-400 border-amber-500/25",
  rejected: "bg-red-500/15 text-red-400 border-red-500/25",
  ops_review: "bg-blue-500/15 text-blue-400 border-blue-500/25",
  legal_review: "bg-purple-500/15 text-purple-400 border-purple-500/25",
};

const CATEGORY_COLORS: Record<string, string> = {
  preferred: "bg-indigo-500/15 text-indigo-400 border-indigo-500/25",
  existing: "bg-cyan-500/15 text-cyan-400 border-cyan-500/25",
  new: "bg-white/[0.07] text-white/50 border-white/[0.12]",
  blacklisted: "bg-red-500/15 text-red-400 border-red-500/25",
};

const RISK_COLORS: Record<string, string> = {
  low: "text-emerald-400",
  medium: "text-amber-400",
  high: "text-red-400",
};

export default function VendorsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkAction, setBulkAction] = useState("approve");
  const [bulkCategory, setBulkCategory] = useState("preferred");
  const [savedViewsOpen, setSavedViewsOpen] = useState(false);
  const [saveViewName, setSaveViewName] = useState("");

  const { data, isLoading, refetch } = useListVendors({
    page, limit: 20,
    ...(search ? { search } : {}),
    ...(category ? { category } : {}),
    ...(status ? { status } : {}),
  });

  const { data: savedViews } = useQuery<any[]>({
    queryKey: ["saved-views-vendor"],
    queryFn: () => apiFetch("/saved-views?entity_type=vendor"),
  });

  const saveViewMutation = useMutation({
    mutationFn: (name: string) =>
      apiFetch("/saved-views", {
        method: "POST",
        body: JSON.stringify({
          entityType: "vendor",
          name,
          filters: { search, category, status },
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["saved-views-vendor"] });
      setSaveViewName("");
      toast({ title: "View saved!" });
    },
  });

  const deleteViewMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/saved-views/${id}`, { method: "DELETE" }).catch(() => null),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved-views-vendor"] }),
  });

  const bulkMutation = useMutation({
    mutationFn: (payload: { ids: number[]; action: string; value?: string }) =>
      apiFetch("/vendors/bulk", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: (result: any) => {
      toast({ title: result.message });
      setSelected(new Set());
      refetch();
    },
  });

  const vendors = data?.data ?? [];
  const meta = data?.meta;
  const allSelected = vendors.length > 0 && vendors.every(v => selected.has(v.id));

  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(vendors.map(v => v.id)));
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
    setCategory(filters.category ?? "");
    setStatus(filters.status ?? "");
    setPage(1);
  };

  return (
    <Layout>
      <PageHeader
        title="Vendors"
        subtitle={`${meta?.total ?? 0} vendors`}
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
            <Link href="/vendors/new">
              <Button size="sm" className="gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                Add Vendor
              </Button>
            </Link>
          </div>
        }
      />

      <div className="p-6 space-y-4">
        {/* Saved Views Panel */}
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
              <p className="text-xs text-muted-foreground">No saved views yet. Apply filters and save.</p>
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
              placeholder="Search vendors..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <select
            value={category}
            onChange={e => { setCategory(e.target.value); setPage(1); }}
            className="h-8 text-sm border border-border rounded px-2 bg-background text-foreground"
          >
            <option value="">All Categories</option>
            {["new", "existing", "preferred", "blacklisted"].map(c => (
              <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
            ))}
          </select>
          <select
            value={status}
            onChange={e => { setStatus(e.target.value); setPage(1); }}
            className="h-8 text-sm border border-border rounded px-2 bg-background text-foreground"
          >
            <option value="">All Statuses</option>
            {["pending", "ops_review", "legal_review", "approved", "rejected"].map(s => (
              <option key={s} value={s}>{s.replace("_", " ")}</option>
            ))}
          </select>
        </div>

        {/* Bulk actions bar */}
        {selected.size > 0 && (
          <div className="flex items-center gap-3 bg-blue-500/10 border border-blue-500/25 rounded-lg px-3 py-2">
            <CheckSquare className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="text-sm text-blue-400 font-medium">{selected.size} selected</span>
            <select
              value={bulkAction}
              onChange={e => setBulkAction(e.target.value)}
              className="h-7 text-xs border border-blue-500/30 rounded px-2 bg-background text-foreground ml-2"
            >
              <option value="approve">Approve</option>
              <option value="reject">Reject</option>
              <option value="set_category">Set Category</option>
              <option value="delete">Delete</option>
            </select>
            {bulkAction === "set_category" && (
              <select
                value={bulkCategory}
                onChange={e => setBulkCategory(e.target.value)}
                className="h-7 text-xs border border-blue-500/30 rounded px-2 bg-background text-foreground"
              >
                {["new", "existing", "preferred", "blacklisted"].map(c => (
                  <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                ))}
              </select>
            )}
            <Button
              size="sm" variant="default"
              className="h-7 text-xs gap-1.5"
              disabled={bulkMutation.isPending}
              onClick={() => bulkMutation.mutate({
                ids: Array.from(selected),
                action: bulkAction,
                value: bulkAction === "set_category" ? bulkCategory : undefined,
              })}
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

        {/* Table */}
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
                {["Vendor ID", "Company", "Contact", "Category", "Status", "Risk", ""].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-2.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-3 bg-muted rounded animate-pulse w-20" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : vendors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center">
                    <Building2 className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No vendors found</p>
                  </td>
                </tr>
              ) : vendors.map(v => (
                <tr
                  key={v.id}
                  className={cn(
                    "border-b border-border hover:bg-muted/20 transition-colors",
                    selected.has(v.id) && "bg-blue-500/[0.04]"
                  )}
                >
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(v.id)}
                      onChange={() => toggleOne(v.id)}
                      className="rounded border-border"
                    />
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-muted-foreground">{v.vendorId}</td>
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-foreground">{v.companyName}</p>
                    <p className="text-xs text-muted-foreground">{v.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-sm text-foreground">{v.contactPerson}</p>
                    <p className="text-xs text-muted-foreground">{v.phone}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border capitalize", CATEGORY_COLORS[v.category] ?? "bg-slate-100 text-slate-700")}>
                      {v.category}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border", STATUS_COLORS[v.approvalStatus] ?? "bg-slate-100 text-slate-700")}>
                      {v.approvalStatus.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <VendorRiskBadge vendorId={v.id} />
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/vendors/${v.id}`} className="inline-flex items-center text-xs text-primary hover:underline">
                      View <ChevronRight className="w-3 h-3 ml-0.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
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

function VendorRiskBadge({ vendorId }: { vendorId: number }) {
  const { data } = useQuery<any>({
    queryKey: ["vendor-risk", vendorId],
    queryFn: () => apiFetch(`/vendors/${vendorId}/risk-score`),
    staleTime: 5 * 60_000,
  });
  if (!data) return <span className="text-xs text-muted-foreground/40">—</span>;
  const colorClass = { low: "text-emerald-400", medium: "text-amber-400", high: "text-red-400" }[data.riskLevel as string] ?? "text-muted-foreground";
  return (
    <div className="flex items-center gap-1">
      <ShieldAlert className={cn("w-3 h-3", colorClass)} />
      <span className={cn("text-xs font-medium capitalize", colorClass)}>{data.riskLevel}</span>
    </div>
  );
}
