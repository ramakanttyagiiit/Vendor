import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { useListVendors, useListTasks, useListUsers } from "@workspace/api-client-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Building2, ClipboardList, UserCog, Search, Loader2, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

type ResultType = "vendor" | "task" | "user";

interface SearchResult {
  id: string;
  type: ResultType;
  title: string;
  subtitle?: string;
  href: string;
}

const ICONS: Record<ResultType, React.ElementType> = {
  vendor: Building2,
  task: ClipboardList,
  user: UserCog,
};
const LABELS: Record<ResultType, string> = { vendor: "Vendor", task: "Task", user: "User" };
const COLORS: Record<ResultType, string> = {
  vendor: "text-emerald-400 bg-emerald-500/15",
  task: "text-blue-400 bg-blue-500/15",
  user: "text-purple-400 bg-purple-500/15",
};

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [, setLocation] = useLocation();
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const q = query.trim();
  const enabled = open && q.length >= 1;

  const { data: vendorsData, isFetching: vFetching } = useListVendors(
    { search: q, limit: 5, page: 1 },
    { query: { enabled, staleTime: 0 } as any }
  );
  const { data: tasksData, isFetching: tFetching } = useListTasks(
    { search: q, limit: 5, page: 1 },
    { query: { enabled, staleTime: 0 } as any }
  );
  const { data: usersData, isFetching: uFetching } = useListUsers(
    { search: q, limit: 5, page: 1 },
    { query: { enabled, staleTime: 0 } as any }
  );

  const loading = enabled && (vFetching || tFetching || uFetching);

  const results: SearchResult[] = [
    ...((vendorsData?.data ?? []) as any[]).map((v: any) => ({
      id: `v-${v.id}`,
      type: "vendor" as const,
      title: v.companyName,
      subtitle: v.vendorId,
      href: `/vendors/${v.id}`,
    })),
    ...((tasksData?.data ?? []) as any[]).map((t: any) => ({
      id: `t-${t.id}`,
      type: "task" as const,
      title: t.title,
      subtitle: t.taskId,
      href: `/tasks/${t.id}`,
    })),
    ...((usersData?.data ?? []) as any[]).map((u: any) => ({
      id: `u-${u.id}`,
      type: "user" as const,
      title: u.name,
      subtitle: u.email,
      href: `/users`,
    })),
  ];

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const navigate = useCallback(
    (href: string) => {
      onClose();
      setLocation(href);
    },
    [onClose, setLocation]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && results[activeIdx]) {
      navigate(results[activeIdx].href);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="p-0 gap-0 max-w-lg overflow-hidden border-border !rounded-xl">
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search vendors, tasks, users…"
            className="flex-1 text-sm bg-transparent outline-none text-foreground placeholder:text-muted-foreground"
          />
          {loading && <Loader2 className="w-3.5 h-3.5 text-muted-foreground animate-spin shrink-0" />}
          <kbd className="hidden sm:flex text-[10px] text-muted-foreground border border-border rounded px-1.5 py-0.5 font-mono">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[360px] overflow-y-auto">
          {!q && (
            <div className="py-10 text-center">
              <Search className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Search vendors, tasks, and users</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Start typing to see results</p>
            </div>
          )}

          {q && !loading && results.length === 0 && (
            <div className="py-10 text-center">
              <p className="text-sm text-muted-foreground">
                No results for <span className="text-foreground font-medium">"{q}"</span>
              </p>
            </div>
          )}

          {results.length > 0 && (
            <div className="p-2 space-y-0.5">
              {(["vendor", "task", "user"] as ResultType[]).map((type) => {
                const group = results.filter((r) => r.type === type);
                if (group.length === 0) return null;
                const Icon = ICONS[type];
                return (
                  <div key={type}>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/50 px-3 pt-3 pb-1">
                      {LABELS[type]}s
                    </p>
                    {group.map((r) => {
                      const idx = results.indexOf(r);
                      return (
                        <button
                          key={r.id}
                          onMouseEnter={() => setActiveIdx(idx)}
                          onClick={() => navigate(r.href)}
                          className={cn(
                            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors group",
                            activeIdx === idx ? "bg-muted" : "hover:bg-muted/50"
                          )}
                        >
                          <div className={cn("w-7 h-7 rounded-md flex items-center justify-center shrink-0", COLORS[type])}>
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate text-foreground">{r.title}</p>
                            {r.subtitle && (
                              <p className="text-xs text-muted-foreground truncate font-mono">{r.subtitle}</p>
                            )}
                          </div>
                          <ArrowRight className={cn("w-3.5 h-3.5 text-muted-foreground/40 shrink-0 transition-transform", activeIdx === idx && "translate-x-0.5")} />
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-border px-4 py-2 flex items-center gap-4 text-[10px] text-muted-foreground/60 bg-muted/30">
          <span className="flex items-center gap-1.5">
            <kbd className="border border-border rounded px-1 py-0.5 font-mono text-[9px]">↑↓</kbd>
            navigate
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="border border-border rounded px-1 py-0.5 font-mono text-[9px]">↵</kbd>
            open
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="border border-border rounded px-1 py-0.5 font-mono text-[9px]">esc</kbd>
            close
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <kbd className="border border-border rounded px-1 py-0.5 font-mono text-[9px]">⌘K</kbd>
            anywhere
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
