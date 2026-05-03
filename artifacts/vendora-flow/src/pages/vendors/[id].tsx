import { useState } from "react";
import { Link, useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Layout, PageHeader } from "@/components/layout";
import {
  useGetVendor, useUpdateVendor, useApproveVendor, useRejectVendor,
  useListVendorDocuments, useUploadVendorDocument, useGetVendorPerformance
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  ArrowLeft, CheckCircle2, XCircle, FileText, TrendingUp,
  ShieldAlert, AlertTriangle, Copy, ExternalLink, Link2,
  CalendarClock,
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
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail ?? "API error");
  }
  return res.json();
}

const APPROVAL_STEPS = ["ops", "legal", "finance", "completed"];

const RISK_CONFIG: Record<string, { label: string; color: string; bg: string; barColor: string }> = {
  low: { label: "Low Risk", color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/25", barColor: "bg-emerald-400" },
  medium: { label: "Medium Risk", color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/25", barColor: "bg-amber-400" },
  high: { label: "High Risk", color: "text-red-400", bg: "bg-red-500/10 border-red-500/25", barColor: "bg-red-400" },
};

export default function VendorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const vendorId = parseInt(id!);
  const { toast } = useToast();
  const qc = useQueryClient();

  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [docOpen, setDocOpen] = useState(false);
  const [docForm, setDocForm] = useState({ documentType: "", fileName: "", fileUrl: "", expiryDate: "" });
  const [portalOpen, setPortalOpen] = useState(false);
  const [portalForm, setPortalForm] = useState({ message: "", expiryDays: 7 });
  const [portalLink, setPortalLink] = useState<string | null>(null);

  const { data: vendor, isLoading, refetch } = useGetVendor(vendorId, { query: { enabled: !!vendorId } as any });
  const { data: docs, refetch: refetchDocs } = useListVendorDocuments(vendorId, { query: { enabled: !!vendorId } as any });
  const { data: perf } = useGetVendorPerformance(vendorId, { query: { enabled: !!vendorId } as any });

  const { data: riskScore } = useQuery<any>({
    queryKey: ["vendor-risk", vendorId],
    queryFn: () => apiFetch(`/vendors/${vendorId}/risk-score`),
    enabled: !!vendorId,
  });

  const approveMutation = useApproveVendor();
  const rejectMutation = useRejectVendor();
  const uploadDoc = useUploadVendorDocument();

  const generatePortalMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/vendors/${vendorId}/portal-link`, {
        method: "POST",
        body: JSON.stringify({ message: portalForm.message || undefined, expiryDays: portalForm.expiryDays }),
      }),
    onSuccess: (data: any) => {
      const fullUrl = `${window.location.origin}${BASE}${data.portalUrl}`;
      setPortalLink(fullUrl);
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const handleApprove = async () => {
    await approveMutation.mutateAsync({ id: vendorId, data: {} });
    refetch();
  };

  const handleReject = async () => {
    await rejectMutation.mutateAsync({ id: vendorId, data: { reason } });
    setRejectOpen(false);
    refetch();
  };

  const handleDocUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    await uploadDoc.mutateAsync({ id: vendorId, data: docForm });
    setDocOpen(false);
    setDocForm({ documentType: "", fileName: "", fileUrl: "", expiryDate: "" });
    refetchDocs();
  };

  const copyPortalLink = () => {
    if (portalLink) {
      navigator.clipboard.writeText(portalLink);
      toast({ title: "Link copied to clipboard!" });
    }
  };

  if (isLoading) return <Layout><div className="p-6 text-muted-foreground text-sm">Loading...</div></Layout>;
  if (!vendor) return <Layout><div className="p-6 text-muted-foreground text-sm">Vendor not found</div></Layout>;

  const stepIdx = APPROVAL_STEPS.indexOf(vendor.approvalStep);
  const canApprove = vendor.approvalStatus !== "approved" && vendor.approvalStatus !== "rejected";
  const risk = riskScore ? RISK_CONFIG[riskScore.riskLevel as string] ?? RISK_CONFIG.low : null;

  return (
    <Layout>
      <PageHeader
        title={vendor.companyName}
        subtitle={vendor.vendorId}
        action={
          <div className="flex gap-2">
            <Link href="/vendors">
              <Button variant="outline" size="sm" className="gap-1.5">
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={() => setPortalOpen(true)} className="gap-1.5">
              <Link2 className="w-3.5 h-3.5" /> Portal Link
            </Button>
            {canApprove && (
              <>
                <Button size="sm" onClick={handleApprove} disabled={approveMutation.isPending} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setRejectOpen(true)} className="gap-1.5">
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className="p-6 space-y-4">
        {/* Approval progress */}
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-0">
              {APPROVAL_STEPS.filter(s => s !== "completed").map((step, i, arr) => (
                <div key={step} className="flex items-center flex-1">
                  <div className="flex flex-col items-center">
                    <div className={cn(
                      "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2",
                      i < stepIdx ? "bg-emerald-500 border-emerald-500 text-white" :
                      i === stepIdx ? "bg-primary border-primary text-white" :
                      "bg-muted border-border text-muted-foreground"
                    )}>{i + 1}</div>
                    <span className="text-[10px] text-muted-foreground mt-1 capitalize">{step}</span>
                  </div>
                  {i < arr.length - 1 && (
                    <div className={cn("flex-1 h-0.5 mx-1", i < stepIdx ? "bg-emerald-400" : "bg-border")} />
                  )}
                </div>
              ))}
            </div>
            <div className="mt-2 text-xs text-center text-muted-foreground">
              Status: <span className="font-medium capitalize text-foreground">{vendor.approvalStatus.replace("_", " ")}</span>
            </div>
          </CardContent>
        </Card>

        {/* Risk Score Card */}
        {riskScore && risk && (
          <div className={cn("border rounded-xl p-4 flex items-start justify-between gap-4", risk.bg)}>
            <div className="flex items-start gap-3">
              <ShieldAlert className={cn("w-5 h-5 mt-0.5 shrink-0", risk.color)} />
              <div>
                <p className={cn("text-sm font-semibold", risk.color)}>{risk.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Risk score: <span className="font-medium text-foreground">{riskScore.riskScore}/100</span>
                </p>
              </div>
            </div>
            <div className="flex-1 max-w-xs space-y-1.5">
              {[
                { label: "Rejection Rate", value: riskScore.rejectionRate, max: 100 },
                { label: "SLA Breach Rate", value: riskScore.slaBreachRate, max: 100 },
                { label: "Doc Completeness", value: riskScore.docCompleteness, max: 100 },
              ].map(({ label, value, max }) => (
                <div key={label} className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground w-28 shrink-0">{label}</span>
                  <div className="flex-1 h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all", risk.barColor)}
                      style={{ width: `${Math.min(100, value)}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-muted-foreground w-10 text-right">{value}%</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <Tabs defaultValue="details">
          <TabsList className="text-xs h-8">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="documents">Documents ({(docs as any[])?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="mt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Company</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {[["PAN", vendor.pan], ["GST", vendor.gst], ["Category", vendor.category], ["Address", vendor.address]].map(([k, v]) => v ? (
                    <div key={k} className="flex gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">{k}</span>
                      <span className="text-foreground capitalize">{v}</span>
                    </div>
                  ) : null)}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Contact</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {[["Person", vendor.contactPerson], ["Email", vendor.email], ["Phone", vendor.phone]].map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">{k}</span>
                      <span className="text-foreground">{v}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
              {vendor.bankName && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm">Banking</CardTitle></CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {[["Bank", vendor.bankName], ["Account", vendor.bankAccountNumber], ["IFSC", vendor.bankIfsc]].map(([k, v]) => v ? (
                      <div key={k} className="flex gap-2">
                        <span className="text-muted-foreground w-20 shrink-0">{k}</span>
                        <span className="text-foreground font-mono text-xs">{v}</span>
                      </div>
                    ) : null)}
                  </CardContent>
                </Card>
              )}
              {vendor.notes && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm">Notes</CardTitle></CardHeader>
                  <CardContent><p className="text-sm text-muted-foreground whitespace-pre-wrap">{vendor.notes}</p></CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="documents" className="mt-3">
            <div className="space-y-2">
              <div className="flex justify-end">
                <Button size="sm" onClick={() => setDocOpen(true)} className="gap-1.5">
                  <FileText className="w-3.5 h-3.5" /> Upload Document
                </Button>
              </div>
              {((docs as any[]) ?? []).length === 0 ? (
                <div className="border border-border rounded-lg p-8 text-center text-sm text-muted-foreground">No documents uploaded</div>
              ) : (
                <div className="border border-border rounded-lg divide-y divide-border">
                  {((docs as any[]) ?? []).map((doc: any) => {
                    const hasExpiry = !!doc.expiryDate;
                    const isExpired = hasExpiry && new Date(doc.expiryDate) < new Date();
                    const daysLeft = hasExpiry
                      ? Math.ceil((new Date(doc.expiryDate).getTime() - Date.now()) / 86400000)
                      : null;
                    const expiryWarn = daysLeft !== null && daysLeft <= 30 && daysLeft > 0;
                    return (
                      <div key={doc.id} className={cn(
                        "flex items-center justify-between px-4 py-3",
                        isExpired && "bg-red-500/[0.05]",
                        expiryWarn && "bg-amber-500/[0.05]"
                      )}>
                        <div>
                          <p className="text-sm font-medium">{doc.documentType}</p>
                          <p className="text-xs text-muted-foreground">{doc.fileName}</p>
                          {hasExpiry && (
                            <div className={cn(
                              "flex items-center gap-1 mt-0.5",
                              isExpired ? "text-red-400" : expiryWarn ? "text-amber-400" : "text-muted-foreground"
                            )}>
                              <CalendarClock className="w-3 h-3" />
                              <span className="text-[10px]">
                                {isExpired
                                  ? `Expired ${Math.abs(daysLeft!)} days ago`
                                  : `Expires ${daysLeft}d — ${new Date(doc.expiryDate).toLocaleDateString()}`}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {isExpired && (
                            <span className="text-xs text-red-400 bg-red-500/15 px-1.5 py-0.5 rounded border border-red-500/25">Expired</span>
                          )}
                          {expiryWarn && !isExpired && (
                            <span className="text-xs text-amber-400 bg-amber-500/15 px-1.5 py-0.5 rounded border border-amber-500/25 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />Expiring
                            </span>
                          )}
                          {doc.fileUrl && (
                            <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View</a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="performance" className="mt-3">
            {perf ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {[
                  ["On-Time Rate", `${perf.onTimeSubmissionRate}%`, "text-emerald-400"],
                  ["Rejection Rate", `${perf.rejectionRate}%`, "text-red-400"],
                  ["Quality Score", `${perf.qualityScore}%`, "text-blue-400"],
                  ["Total Tasks", String(perf.totalTasks), "text-foreground"],
                  ["Completed", String(perf.completedTasks), "text-emerald-400"],
                  ["Pending", String(perf.pendingTasks), "text-amber-400"],
                ].map(([label, value, color]) => (
                  <Card key={label}>
                    <CardContent className="pt-4">
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className={cn("text-2xl font-bold mt-1", color)}>{value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : <p className="text-sm text-muted-foreground">No performance data available</p>}
          </TabsContent>
        </Tabs>
      </div>

      {/* Reject dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject Vendor</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Label className="text-sm">Rejection Reason *</Label>
            <Textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Provide a reason..." rows={3} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleReject} disabled={!reason || rejectMutation.isPending}>
              {rejectMutation.isPending ? "Rejecting..." : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upload doc dialog */}
      <Dialog open={docOpen} onOpenChange={setDocOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Upload Document</DialogTitle></DialogHeader>
          <form onSubmit={handleDocUpload} className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Document Type *</Label>
              <Input value={docForm.documentType} onChange={e => setDocForm(f => ({ ...f, documentType: e.target.value }))} required />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">File Name *</Label>
              <Input value={docForm.fileName} onChange={e => setDocForm(f => ({ ...f, fileName: e.target.value }))} required />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">File URL *</Label>
              <Input type="url" value={docForm.fileUrl} onChange={e => setDocForm(f => ({ ...f, fileUrl: e.target.value }))} required placeholder="https://" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Expiry Date (optional)</Label>
              <Input type="date" value={docForm.expiryDate} onChange={e => setDocForm(f => ({ ...f, expiryDate: e.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDocOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={uploadDoc.isPending}>Upload</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Portal link dialog */}
      <Dialog open={portalOpen} onOpenChange={v => { setPortalOpen(v); if (!v) setPortalLink(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Generate Self-Service Portal Link</DialogTitle></DialogHeader>
          {!portalLink ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Send this link to <strong className="text-foreground">{vendor.companyName}</strong> so they can fill in their details directly.
              </p>
              <div className="space-y-1.5">
                <Label className="text-xs">Message to vendor (optional)</Label>
                <Textarea
                  value={portalForm.message}
                  onChange={e => setPortalForm(f => ({ ...f, message: e.target.value }))}
                  placeholder="Please complete your vendor registration details..."
                  rows={3}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Link Expiry (days)</Label>
                <Input
                  type="number" min={1} max={30}
                  value={portalForm.expiryDays}
                  onChange={e => setPortalForm(f => ({ ...f, expiryDays: parseInt(e.target.value) || 7 }))}
                  className="w-24"
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPortalOpen(false)}>Cancel</Button>
                <Button onClick={() => generatePortalMutation.mutate()} disabled={generatePortalMutation.isPending} className="gap-1.5">
                  <Link2 className="w-3.5 h-3.5" />
                  {generatePortalMutation.isPending ? "Generating..." : "Generate Link"}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-400 text-sm font-medium">
                <CheckCircle2 className="w-4 h-4" />
                Portal link created successfully!
              </div>
              <div className="bg-muted/40 border border-border rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1.5">Share this link with the vendor:</p>
                <p className="text-xs font-mono text-foreground break-all">{portalLink}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={copyPortalLink} className="gap-1.5 flex-1">
                  <Copy className="w-3.5 h-3.5" /> Copy Link
                </Button>
                <Button variant="outline" size="sm" onClick={() => window.open(portalLink, "_blank")} className="gap-1.5 flex-1">
                  <ExternalLink className="w-3.5 h-3.5" /> Open Portal
                </Button>
              </div>
              <DialogFooter>
                <Button onClick={() => { setPortalOpen(false); setPortalLink(null); }}>Done</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
