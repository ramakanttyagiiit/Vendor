import { useState } from "react";
import { Link, useParams } from "wouter";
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
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { ArrowLeft, CheckCircle2, XCircle, FileText, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const APPROVAL_STEPS = ["ops", "legal", "finance", "completed"];

export default function VendorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const vendorId = parseInt(id!);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [docOpen, setDocOpen] = useState(false);
  const [docForm, setDocForm] = useState({ documentType: "", fileName: "", fileUrl: "" });

  const { data: vendor, isLoading, refetch } = useGetVendor(vendorId, { query: { enabled: !!vendorId } as any });
  const { data: docs } = useListVendorDocuments(vendorId, { query: { enabled: !!vendorId } as any });
  const { data: perf } = useGetVendorPerformance(vendorId, { query: { enabled: !!vendorId } as any });
  const approveMutation = useApproveVendor();
  const rejectMutation = useRejectVendor();
  const uploadDoc = useUploadVendorDocument();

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
    setDocForm({ documentType: "", fileName: "", fileUrl: "" });
  };

  if (isLoading) return <Layout><div className="p-6 text-muted-foreground text-sm">Loading...</div></Layout>;
  if (!vendor) return <Layout><div className="p-6 text-muted-foreground text-sm">Vendor not found</div></Layout>;

  const stepIdx = APPROVAL_STEPS.indexOf(vendor.approvalStep);
  const canApprove = vendor.approvalStatus !== "approved" && vendor.approvalStatus !== "rejected";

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
                  {((docs as any[]) ?? []).map((doc: any) => (
                    <div key={doc.id} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <p className="text-sm font-medium">{doc.documentType}</p>
                        <p className="text-xs text-muted-foreground">{doc.fileName}</p>
                      </div>
                      <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View</a>
                    </div>
                  ))}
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
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDocOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={uploadDoc.isPending}>Upload</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
