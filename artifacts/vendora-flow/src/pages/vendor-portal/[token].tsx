import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Building2, CheckCircle2, AlertTriangle, Clock } from "lucide-react";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
const API = `${BASE}/api`;

interface PortalInfo {
  vendorId: number;
  vendorName: string;
  contactPerson: string;
  email: string;
  message?: string;
  form?: {
    id: number;
    name: string;
    description?: string;
    fields: any[];
  };
  expiresAt?: string;
}

type PageState = "loading" | "ready" | "submitting" | "success" | "error";

export default function VendorPortalPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<PageState>("loading");
  const [info, setInfo] = useState<PortalInfo | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [vendorFields, setVendorFields] = useState({
    contactPerson: "",
    phone: "",
    address: "",
    pan: "",
    gst: "",
    bankName: "",
    bankAccountNumber: "",
    bankIfsc: "",
  });

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/portal/${token}`)
      .then(async r => {
        if (!r.ok) {
          const data = await r.json().catch(() => ({}));
          throw new Error(data.detail ?? "Link invalid or expired");
        }
        return r.json();
      })
      .then(data => {
        setInfo(data);
        setVendorFields(f => ({
          ...f,
          contactPerson: data.contactPerson ?? "",
        }));
        setState("ready");
      })
      .catch(e => {
        setErrorMsg(e.message);
        setState("error");
      });
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("submitting");
    try {
      const res = await fetch(`${API}/portal/${token}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...vendorFields,
          formData: Object.keys(formValues).length > 0 ? formValues : undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail ?? "Submission failed");
      }
      setState("success");
    } catch (e: any) {
      setErrorMsg(e.message);
      setState("error");
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="border-b border-border px-6 py-4 flex items-center gap-3">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)" }}
        >
          <Building2 className="w-4 h-4 text-white" />
        </div>
        <span className="font-semibold text-base text-foreground">VendoraFlow</span>
        <span className="text-muted-foreground text-sm ml-2">Vendor Self-Service Portal</span>
      </div>

      <div className="flex-1 flex items-start justify-center p-6">
        <div className="w-full max-w-xl">
          {state === "loading" && (
            <div className="mt-20 text-center">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Loading portal...</p>
            </div>
          )}

          {state === "error" && (
            <div className="mt-20 text-center">
              <div className="w-12 h-12 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-6 h-6 text-red-400" />
              </div>
              <h2 className="text-base font-semibold text-foreground mb-2">Link Unavailable</h2>
              <p className="text-sm text-muted-foreground">{errorMsg || "This portal link is invalid or has expired."}</p>
            </div>
          )}

          {state === "success" && (
            <div className="mt-20 text-center">
              <div className="w-14 h-14 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
              </div>
              <h2 className="text-lg font-semibold text-foreground mb-2">Submission Received!</h2>
              <p className="text-sm text-muted-foreground">
                Thank you. Your information has been submitted successfully and is under review.
              </p>
            </div>
          )}

          {(state === "ready" || state === "submitting") && info && (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Greeting */}
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4">
                <h2 className="text-base font-semibold text-foreground mb-1">
                  Hello, {info.vendorName}!
                </h2>
                {info.message && (
                  <p className="text-sm text-muted-foreground mt-1">{info.message}</p>
                )}
                {info.expiresAt && (
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-amber-400">
                    <Clock className="w-3 h-3" />
                    Expires: {new Date(info.expiresAt).toLocaleDateString()}
                  </div>
                )}
              </div>

              {/* Vendor Information */}
              <div className="border border-border rounded-xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-foreground">Contact Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { key: "contactPerson", label: "Contact Person", placeholder: "Full name" },
                    { key: "phone", label: "Phone", placeholder: "+91 XXXXX XXXXX" },
                    { key: "pan", label: "PAN Number", placeholder: "AABCP1234Z" },
                    { key: "gst", label: "GST Number", placeholder: "22AABCP1234Z1ZA" },
                  ].map(f => (
                    <div key={f.key} className="space-y-1.5">
                      <Label className="text-xs">{f.label}</Label>
                      <Input
                        value={(vendorFields as any)[f.key]}
                        onChange={e => setVendorFields(v => ({ ...v, [f.key]: e.target.value }))}
                        placeholder={f.placeholder}
                        className="h-8 text-sm"
                      />
                    </div>
                  ))}
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs">Address</Label>
                    <Textarea
                      value={vendorFields.address}
                      onChange={e => setVendorFields(v => ({ ...v, address: e.target.value }))}
                      placeholder="Full business address..."
                      rows={2}
                      className="text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Banking */}
              <div className="border border-border rounded-xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-foreground">Banking Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { key: "bankName", label: "Bank Name", placeholder: "State Bank of India" },
                    { key: "bankAccountNumber", label: "Account Number", placeholder: "XXXXXXXXXX" },
                    { key: "bankIfsc", label: "IFSC Code", placeholder: "SBIN0001234" },
                  ].map(f => (
                    <div key={f.key} className="space-y-1.5">
                      <Label className="text-xs">{f.label}</Label>
                      <Input
                        value={(vendorFields as any)[f.key]}
                        onChange={e => setVendorFields(v => ({ ...v, [f.key]: e.target.value }))}
                        placeholder={f.placeholder}
                        className="h-8 text-sm font-mono"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Dynamic Form Fields */}
              {info.form && (info.form.fields ?? []).length > 0 && (
                <div className="border border-border rounded-xl p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-foreground">{info.form.name}</h3>
                  {info.form.description && (
                    <p className="text-xs text-muted-foreground">{info.form.description}</p>
                  )}
                  {(info.form.fields ?? []).map((field: any) => (
                    <div key={field.id} className="space-y-1.5">
                      <Label className="text-xs">
                        {field.label}
                        {field.required && <span className="text-red-400 ml-1">*</span>}
                      </Label>
                      {field.type === "textarea" ? (
                        <Textarea
                          value={formValues[field.id] ?? ""}
                          onChange={e => setFormValues(v => ({ ...v, [field.id]: e.target.value }))}
                          required={field.required}
                          rows={3}
                          className="text-sm"
                        />
                      ) : field.type === "dropdown" ? (
                        <select
                          value={formValues[field.id] ?? ""}
                          onChange={e => setFormValues(v => ({ ...v, [field.id]: e.target.value }))}
                          required={field.required}
                          className="w-full h-8 text-sm border border-border rounded px-2 bg-background text-foreground"
                        >
                          <option value="">Select...</option>
                          {(field.options ?? []).map((o: string) => (
                            <option key={o} value={o}>{o}</option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          type={field.type === "date" ? "date" : "text"}
                          value={formValues[field.id] ?? ""}
                          onChange={e => setFormValues(v => ({ ...v, [field.id]: e.target.value }))}
                          required={field.required}
                          placeholder={field.placeholder}
                          className="h-8 text-sm"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              <Button
                type="submit"
                className="w-full gap-2"
                disabled={state === "submitting"}
              >
                {state === "submitting" ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Submitting...
                  </>
                ) : "Submit Information"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
