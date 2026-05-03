import { useState } from "react";
import { useLocation } from "wouter";
import { Layout, PageHeader } from "@/components/layout";
import { useCreateVendor } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";

export default function NewVendorPage() {
  const [, setLocation] = useLocation();
  const createVendor = useCreateVendor();
  const [form, setForm] = useState({
    companyName: "", pan: "", gst: "", contactPerson: "", email: "",
    phone: "", address: "", bankName: "", bankAccountNumber: "", bankIfsc: "",
    category: "new", notes: "",
  });
  const [error, setError] = useState("");

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const v = await createVendor.mutateAsync({ data: form });
      setLocation(`/vendors/${v.id}`);
    } catch (err: any) {
      setError(err?.data?.detail ?? err?.message ?? "Failed to create vendor");
    }
  };

  return (
    <Layout>
      <PageHeader
        title="New Vendor"
        subtitle="Register a new vendor"
        action={
          <Link href="/vendors">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Button>
          </Link>
        }
      />
      <div className="p-6 max-w-3xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm">Company Information</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Company Name *</Label>
                <Input value={form.companyName} onChange={set("companyName")} required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">PAN</Label>
                <Input value={form.pan} onChange={set("pan")} placeholder="ABCDE1234F" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">GST</Label>
                <Input value={form.gst} onChange={set("gst")} placeholder="22AAAAA0000A1Z5" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Category</Label>
                <select value={form.category} onChange={set("category")} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  {["new", "existing", "preferred"].map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Address</Label>
                <Textarea value={form.address} onChange={set("address")} rows={2} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm">Contact Details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Contact Person *</Label>
                <Input value={form.contactPerson} onChange={set("contactPerson")} required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Email *</Label>
                <Input type="email" value={form.email} onChange={set("email")} required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Phone *</Label>
                <Input value={form.phone} onChange={set("phone")} required />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm">Bank Details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Bank Name</Label>
                <Input value={form.bankName} onChange={set("bankName")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Account Number</Label>
                <Input value={form.bankAccountNumber} onChange={set("bankAccountNumber")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">IFSC Code</Label>
                <Input value={form.bankIfsc} onChange={set("bankIfsc")} />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Notes</Label>
                <Textarea value={form.notes} onChange={set("notes")} rows={2} />
              </div>
            </CardContent>
          </Card>

          {error && <div className="text-destructive text-sm bg-destructive/10 px-3 py-2 rounded">{error}</div>}

          <div className="flex gap-2">
            <Button type="submit" disabled={createVendor.isPending}>
              {createVendor.isPending ? "Creating..." : "Create Vendor"}
            </Button>
            <Link href="/vendors"><Button type="button" variant="outline">Cancel</Button></Link>
          </div>
        </form>
      </div>
    </Layout>
  );
}
