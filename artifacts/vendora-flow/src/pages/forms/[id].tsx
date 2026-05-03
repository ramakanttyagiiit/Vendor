import { useState, useEffect } from "react";
import { Link, useParams, useLocation } from "wouter";
import { Layout, PageHeader } from "@/components/layout";
import { useGetForm, useCreateForm, useUpdateForm, usePublishForm } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Plus, Trash2, GripVertical, Globe } from "lucide-react";

const FIELD_TYPES = ["text", "textarea", "number", "email", "phone", "date", "dropdown", "checkbox", "file_upload", "radio"];

interface FormField {
  id: string;
  type: string;
  label: string;
  placeholder?: string;
  required: boolean;
  options?: string[];
  order: number;
}

function FieldEditor({ field, onChange, onDelete }: {
  field: FormField;
  onChange: (f: FormField) => void;
  onDelete: () => void;
}) {
  return (
    <div className="border border-border rounded-lg p-3 bg-card group">
      <div className="flex items-center gap-2 mb-3">
        <GripVertical className="w-4 h-4 text-muted-foreground/40 cursor-grab" />
        <div className="flex gap-2 flex-1">
          <Input
            value={field.label}
            onChange={e => onChange({ ...field, label: e.target.value })}
            placeholder="Field label"
            className="h-7 text-sm flex-1"
          />
          <select
            value={field.type}
            onChange={e => onChange({ ...field, type: e.target.value })}
            className="h-7 text-xs border border-border rounded px-2 bg-background"
          >
            {FIELD_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={field.required}
              onChange={e => onChange({ ...field, required: e.target.checked })}
              className="w-3 h-3"
            />
            Req
          </label>
        </div>
        <button onClick={onDelete} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {field.type !== "checkbox" && field.type !== "file_upload" && (
        <Input
          value={field.placeholder ?? ""}
          onChange={e => onChange({ ...field, placeholder: e.target.value })}
          placeholder="Placeholder text (optional)"
          className="h-7 text-xs"
        />
      )}
      {(field.type === "dropdown" || field.type === "radio") && (
        <div className="mt-2">
          <Input
            value={field.options?.join(", ") ?? ""}
            onChange={e => onChange({ ...field, options: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })}
            placeholder="Options: Option A, Option B, ..."
            className="h-7 text-xs"
          />
        </div>
      )}
    </div>
  );
}

export default function FormBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";
  const formId = isNew ? null : parseInt(id!);
  const [, setLocation] = useLocation();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [templateType, setTemplateType] = useState("custom");
  const [fields, setFields] = useState<FormField[]>([]);
  const [error, setError] = useState("");

  const { data: form, isLoading } = useGetForm(formId!, { query: { enabled: !!formId } as any });
  const createForm = useCreateForm();
  const updateForm = useUpdateForm();
  const publishForm = usePublishForm();

  useEffect(() => {
    if (form) {
      setName(form.name);
      setDescription(form.description ?? "");
      setTemplateType(form.templateType);
      setFields((form.fields as FormField[]) ?? []);
    }
  }, [form]);

  const addField = () => {
    const newField: FormField = {
      id: `f${Date.now()}`,
      type: "text",
      label: `Field ${fields.length + 1}`,
      required: false,
      order: fields.length + 1,
    };
    setFields([...fields, newField]);
  };

  const updateField = (i: number, f: FormField) =>
    setFields(fields => fields.map((x, idx) => idx === i ? f : x));

  const deleteField = (i: number) =>
    setFields(fields => fields.filter((_, idx) => idx !== i));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (isNew) {
        const created = await createForm.mutateAsync({ data: { name, description, templateType, fields: fields as any } });
        setLocation(`/forms/${created.id}`);
      } else {
        await updateForm.mutateAsync({ id: formId!, data: { name, description, templateType, fields: fields as any } });
      }
    } catch (err: any) {
      setError(err?.data?.detail ?? err?.message ?? "Save failed");
    }
  };

  const handlePublish = async () => {
    if (!formId) return;
    await publishForm.mutateAsync({ id: formId });
  };

  if (!isNew && isLoading) return <Layout><div className="p-6 text-sm text-muted-foreground">Loading...</div></Layout>;

  return (
    <Layout>
      <PageHeader
        title={isNew ? "New Form" : name || "Form Builder"}
        subtitle={isNew ? "Create a form template" : `${fields.length} fields · v${form?.version ?? 1}`}
        action={
          <div className="flex gap-2">
            <Link href="/forms">
              <Button variant="outline" size="sm" className="gap-1.5">
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </Button>
            </Link>
            {!isNew && !form?.isPublished && (
              <Button size="sm" variant="outline" onClick={handlePublish} className="gap-1.5 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
                <Globe className="w-3.5 h-3.5" /> Publish
              </Button>
            )}
            {form?.isPublished && (
              <span className="inline-flex items-center px-2 py-1 bg-emerald-100 text-emerald-700 text-xs rounded font-medium">
                Published
              </span>
            )}
          </div>
        }
      />

      <div className="p-6 max-w-3xl">
        <form onSubmit={handleSave} className="space-y-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm">Form Details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Form Name *</Label>
                <Input value={name} onChange={e => setName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Template Type</Label>
                <select value={templateType} onChange={e => setTemplateType(e.target.value)} className="w-full h-9 text-sm border border-border rounded px-2 bg-background">
                  {["custom","kyc","compliance","bank","vendor_assessment"].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Description</Label>
                <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3 flex-row items-center justify-between">
              <CardTitle className="text-sm">Fields ({fields.length})</CardTitle>
              <Button type="button" size="sm" variant="outline" onClick={addField} className="gap-1.5 h-7 text-xs">
                <Plus className="w-3 h-3" /> Add Field
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {fields.length === 0 ? (
                <div className="py-6 text-center border border-dashed border-border rounded-lg">
                  <p className="text-sm text-muted-foreground mb-2">No fields yet</p>
                  <Button type="button" variant="outline" size="sm" onClick={addField} className="gap-1.5">
                    <Plus className="w-3.5 h-3.5" /> Add First Field
                  </Button>
                </div>
              ) : fields.map((f, i) => (
                <FieldEditor key={f.id} field={f} onChange={updated => updateField(i, updated)} onDelete={() => deleteField(i)} />
              ))}
            </CardContent>
          </Card>

          {error && <div className="text-destructive text-sm bg-destructive/10 px-3 py-2 rounded">{error}</div>}

          <div className="flex gap-2">
            <Button type="submit" disabled={createForm.isPending || updateForm.isPending}>
              {(createForm.isPending || updateForm.isPending) ? "Saving..." : "Save Form"}
            </Button>
            <Link href="/forms"><Button type="button" variant="outline">Cancel</Button></Link>
          </div>
        </form>
      </div>
    </Layout>
  );
}
