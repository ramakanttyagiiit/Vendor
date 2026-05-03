import { useState } from "react";
import { Link } from "wouter";
import { Layout, PageHeader } from "@/components/layout";
import { useListVendors } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Building2, Plus, Search, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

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

export default function VendorsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");

  const { data, isLoading } = useListVendors({
    page, limit: 20,
    ...(search ? { search } : {}),
    ...(category ? { category } : {}),
    ...(status ? { status } : {}),
  });

  const vendors = data?.data ?? [];
  const meta = data?.meta;

  return (
    <Layout>
      <PageHeader
        title="Vendors"
        subtitle={`${meta?.total ?? 0} vendors`}
        action={
          <Link href="/vendors/new">
            <Button size="sm" className="gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Add Vendor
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

        {/* Table */}
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                {["Vendor ID", "Company", "Contact", "Category", "Status", ""].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-2.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    {Array.from({ length: 6 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-3 bg-muted rounded animate-pulse w-20" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : vendors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <Building2 className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No vendors found</p>
                  </td>
                </tr>
              ) : vendors.map(v => (
                <tr key={v.id} className="border-b border-border hover:bg-muted/20 transition-colors">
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
                    <Link href={`/vendors/${v.id}`}>
                      <a className="inline-flex items-center text-xs text-primary hover:underline">
                        View <ChevronRight className="w-3 h-3 ml-0.5" />
                      </a>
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
