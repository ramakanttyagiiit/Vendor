import { useState, useEffect } from "react";
import { Layout, PageHeader } from "@/components/layout";
import {
  Server, Database, Code2, Key, GitBranch, Zap, Package,
  Terminal, Shield, Clock, BookOpen, ChevronRight, ChevronDown,
  Search, AlertTriangle, Globe, Layers, Pencil, EyeOff, Eye,
  Plus, Save, X, Loader2, CheckCircle2, Star, Send, RotateCcw,
  History, Trash2, Tag,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthStore } from "@/lib/auth";
import { cn } from "@/lib/utils";

const BASE_URL = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

async function apiFetch(path: string, opts?: RequestInit) {
  const token = localStorage.getItem("vendora_access");
  const res = await fetch(`${BASE_URL}/api${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(opts?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

/* ── helpers ─────────────────────────────────────────────────────────────── */
function Badge({ color, children }: { color: string; children: React.ReactNode }) {
  const map: Record<string, string> = {
    blue:   "bg-blue-500/15 text-blue-400 border-blue-500/25",
    green:  "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
    amber:  "bg-amber-500/15 text-amber-400 border-amber-500/25",
    red:    "bg-red-500/15 text-red-400 border-red-500/25",
    purple: "bg-violet-500/15 text-violet-400 border-violet-500/25",
    gray:   "bg-muted/50 text-muted-foreground border-border",
    cyan:   "bg-cyan-500/15 text-cyan-400 border-cyan-500/25",
  };
  return (
    <span className={cn("inline-flex items-center border rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide", map[color] ?? map.gray)}>
      {children}
    </span>
  );
}

function Code({ children }: { children: string }) {
  return (
    <code className="bg-muted/40 border border-border rounded px-1.5 py-0.5 text-[11px] font-mono text-foreground/90">
      {children}
    </code>
  );
}

function CodeBlock({ children, lang = "bash" }: { children: string; lang?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(children.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="relative rounded-lg bg-[#0d1117] border border-border overflow-hidden my-3">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/50 bg-white/[0.02]">
        <span className="text-[10px] font-mono text-muted-foreground">{lang}</span>
        <button
          onClick={copy}
          className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
        >
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
      <pre className="p-4 text-[12px] font-mono text-foreground/80 overflow-x-auto leading-relaxed whitespace-pre">
        {children.trim()}
      </pre>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-border rounded-xl overflow-hidden mb-4">
      <div className="px-4 py-3 bg-muted/20 border-b border-border">
        <h2 className="text-sm font-bold">{title}</h2>
      </div>
      <div className="px-4 py-4 space-y-3 text-sm">{children}</div>
    </div>
  );
}

function SubSection({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border border-border/60 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3.5 py-2.5 bg-muted/10 hover:bg-muted/20 transition-colors text-left"
      >
        <span className="text-[13px] font-semibold">{title}</span>
        {open ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />}
      </button>
      {open && <div className="px-3.5 py-3 space-y-2">{children}</div>}
    </div>
  );
}

function TableRow({ cols }: { cols: (string | React.ReactNode)[] }) {
  return (
    <tr className="border-b border-border/50 hover:bg-muted/10 transition-colors">
      {cols.map((c, i) => (
        <td key={i} className="px-3 py-2 text-[12px] align-top">{c}</td>
      ))}
    </tr>
  );
}

function SchemaTable({ columns }: { columns: { name: string; type: string; nullable?: boolean; note?: string }[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border/50 mt-2">
      <table className="w-full text-[12px]">
        <thead>
          <tr className="bg-muted/20 border-b border-border/50">
            <th className="px-3 py-2 text-left font-semibold text-muted-foreground">Column</th>
            <th className="px-3 py-2 text-left font-semibold text-muted-foreground">Type</th>
            <th className="px-3 py-2 text-left font-semibold text-muted-foreground">Nullable</th>
            <th className="px-3 py-2 text-left font-semibold text-muted-foreground">Notes</th>
          </tr>
        </thead>
        <tbody>
          {columns.map(c => (
            <TableRow key={c.name} cols={[
              <code className="font-mono text-[11px] text-foreground/90">{c.name}</code>,
              <code className="font-mono text-[11px] text-cyan-400">{c.type}</code>,
              c.nullable ? <span className="text-muted-foreground">Yes</span> : <Badge color="amber">NOT NULL</Badge>,
              <span className="text-muted-foreground">{c.note ?? ""}</span>,
            ]} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── NAV ─────────────────────────────────────────────────────────────────── */
const SECTIONS = [
  { id: "overview",     icon: BookOpen,   label: "Overview"          },
  { id: "prereqs",      icon: Package,    label: "Prerequisites"     },
  { id: "setup",        icon: Terminal,   label: "Local Setup"       },
  { id: "envvars",      icon: Key,        label: "Environment Vars"  },
  { id: "schema",       icon: Database,   label: "Database Schema"   },
  { id: "backend",      icon: Server,     label: "Backend (API)"     },
  { id: "frontend",     icon: Globe,      label: "Frontend"          },
  { id: "libs",         icon: Layers,     label: "Shared Libraries"  },
  { id: "auth",         icon: Shield,     label: "Auth Flow"         },
  { id: "scheduler",    icon: Clock,      label: "Background Jobs"   },
  { id: "workflow",     icon: GitBranch,  label: "Dev Workflow"      },
  { id: "api_explorer", icon: Zap,        label: "API Explorer"      },
  { id: "changelog",    icon: History,    label: "Changelog"         },
];

const CHANGELOG_CATS: { id: string; label: string; color: string }[] = [
  { id: "new",      label: "New",      color: "text-blue-400 bg-blue-500/15 border-blue-500/25" },
  { id: "changed",  label: "Changed",  color: "text-amber-400 bg-amber-500/15 border-amber-500/25" },
  { id: "fixed",    label: "Fixed",    color: "text-emerald-400 bg-emerald-500/15 border-emerald-500/25" },
  { id: "removed",  label: "Removed",  color: "text-red-400 bg-red-500/15 border-red-500/25" },
  { id: "security", label: "Security", color: "text-purple-400 bg-purple-500/15 border-purple-500/25" },
];

/* ── API EXPLORER DATA ────────────────────────────────────────────────────── */
const EXPLORER_ENDPOINTS = [
  { group: "Health",   method: "GET",   path: "/api/healthz",                     name: "Health check",              body: false },
  { group: "Auth",     method: "POST",  path: "/api/auth/login",                  name: "Login",                     body: true,  bodyTemplate: '{\n  "email": "admin@vendoraflow.com",\n  "password": "Admin@123"\n}' },
  { group: "Auth",     method: "GET",   path: "/api/auth/me",                     name: "Current user (me)",         body: false },
  { group: "Auth",     method: "POST",  path: "/api/auth/logout",                 name: "Logout",                    body: false },
  { group: "Vendors",  method: "GET",   path: "/api/vendors?page=1&limit=10",     name: "List vendors",              body: false },
  { group: "Vendors",  method: "POST",  path: "/api/vendors",                     name: "Create vendor",             body: true,  bodyTemplate: '{\n  "companyName": "Test Corp",\n  "contactPerson": "John",\n  "email": "test@corp.com",\n  "phone": "9999999999",\n  "category": "new"\n}' },
  { group: "Tasks",    method: "GET",   path: "/api/tasks?page=1&limit=10",       name: "List tasks",                body: false },
  { group: "Tasks",    method: "POST",  path: "/api/tasks",                       name: "Create task",               body: true,  bodyTemplate: '{\n  "title": "New Task",\n  "priority": "medium",\n  "status": "draft",\n  "vendorIds": []\n}' },
  { group: "Users",    method: "GET",   path: "/api/users?page=1&limit=20",       name: "List users",                body: false },
  { group: "Departments", method: "GET", path: "/api/departments",               name: "List departments",          body: false },
  { group: "Analytics", method: "GET", path: "/api/analytics/summary",           name: "Analytics summary",         body: false },
  { group: "Dashboard", method: "GET", path: "/api/dashboard/summary",           name: "Dashboard summary",         body: false },
  { group: "Dashboard", method: "GET", path: "/api/dashboard/onboarding-progress", name: "Onboarding pipeline",    body: false },
  { group: "Settings", method: "GET",  path: "/api/settings",                    name: "App settings",              body: false },
  { group: "Settings", method: "GET",  path: "/api/settings/sla",                name: "SLA configs",               body: false },
  { group: "Roles",    method: "GET",  path: "/api/roles",                       name: "List roles",                body: false },
  { group: "Roles",    method: "GET",  path: "/api/roles/permissions/keys",      name: "Permission keys",           body: false },
  { group: "Notifications", method: "GET", path: "/api/notifications?limit=10", name: "List notifications",        body: false },
  { group: "Reports",  method: "GET",  path: "/api/reports/export/vendors",      name: "Vendor CSV export",         body: false },
  { group: "Audit",    method: "GET",  path: "/api/audit?limit=10",              name: "Audit logs",                body: false },
] as const;

/* ── SCHEMA DATA ──────────────────────────────────────────────────────────── */
const TABLES = [
  {
    name: "users",
    desc: "Platform users (ops, legal, finance, admins).",
    cols: [
      { name: "id", type: "INTEGER PK", note: "Auto-increment" },
      { name: "name", type: "VARCHAR", note: "" },
      { name: "email", type: "VARCHAR UNIQUE", note: "Indexed" },
      { name: "password_hash", type: "VARCHAR", note: "bcrypt hash" },
      { name: "role", type: "VARCHAR", note: "super_admin | ops_team | legal | finance | security | it" },
      { name: "department_id", type: "INTEGER FK", nullable: true, note: "→ departments.id" },
      { name: "status", type: "VARCHAR", note: "active | inactive" },
      { name: "avatar_url", type: "VARCHAR", nullable: true, note: "" },
      { name: "created_at / updated_at", type: "TIMESTAMPTZ", note: "Auto-managed" },
    ],
  },
  {
    name: "refresh_tokens",
    desc: "JWT refresh tokens issued to users.",
    cols: [
      { name: "id", type: "INTEGER PK", note: "" },
      { name: "user_id", type: "INTEGER FK", note: "→ users.id" },
      { name: "token", type: "VARCHAR UNIQUE", note: "Hashed JWT" },
      { name: "expires_at", type: "TIMESTAMPTZ", note: "30-day window" },
      { name: "created_at", type: "TIMESTAMPTZ", note: "" },
    ],
  },
  {
    name: "departments",
    desc: "Organisational departments that own tasks.",
    cols: [
      { name: "id", type: "INTEGER PK", note: "" },
      { name: "name", type: "VARCHAR UNIQUE", note: "" },
      { name: "head_id", type: "INTEGER FK", nullable: true, note: "→ users.id" },
      { name: "created_at / updated_at", type: "TIMESTAMPTZ", note: "" },
    ],
  },
  {
    name: "vendors",
    desc: "Vendor master record — the core entity of the platform.",
    cols: [
      { name: "id", type: "INTEGER PK", note: "" },
      { name: "vendor_id", type: "VARCHAR UNIQUE", note: "e.g. VEND-2026-0001" },
      { name: "company_name", type: "VARCHAR", note: "" },
      { name: "pan / gst", type: "VARCHAR", nullable: true, note: "KYC fields" },
      { name: "contact_person", type: "VARCHAR", note: "" },
      { name: "email / phone", type: "VARCHAR", note: "" },
      { name: "address", type: "TEXT", nullable: true, note: "" },
      { name: "bank_name / bank_account_number / bank_ifsc", type: "VARCHAR", nullable: true, note: "Banking details" },
      { name: "category", type: "VARCHAR", note: "new | existing | preferred | blacklisted" },
      { name: "approval_status", type: "VARCHAR", note: "pending | ops_review | legal_review | approved | rejected" },
      { name: "approval_step", type: "VARCHAR", note: "ops → legal → finance → completed" },
      { name: "performance_score", type: "NUMERIC(5,2)", nullable: true, note: "0–100" },
      { name: "notes", type: "TEXT", nullable: true, note: "" },
      { name: "user_id", type: "INTEGER FK", nullable: true, note: "→ users.id (creator)" },
      { name: "created_at / updated_at", type: "TIMESTAMPTZ", note: "" },
    ],
  },
  {
    name: "vendor_documents",
    desc: "Documents uploaded by or for a vendor (with optional expiry).",
    cols: [
      { name: "id", type: "INTEGER PK", note: "" },
      { name: "vendor_id", type: "INTEGER FK", note: "→ vendors.id" },
      { name: "document_type", type: "VARCHAR", note: "e.g. GST Certificate" },
      { name: "file_name / file_url", type: "VARCHAR", note: "" },
      { name: "file_size", type: "INTEGER", nullable: true, note: "Bytes" },
      { name: "status", type: "VARCHAR", note: "pending | approved | rejected" },
      { name: "expiry_date", type: "TIMESTAMPTZ", nullable: true, note: "Triggers expiry alerts" },
      { name: "uploaded_at", type: "TIMESTAMPTZ", note: "" },
    ],
  },
  {
    name: "vendor_portal_tokens",
    desc: "Self-service portal links shared with external vendors.",
    cols: [
      { name: "id", type: "INTEGER PK", note: "" },
      { name: "vendor_id", type: "INTEGER FK", note: "→ vendors.id" },
      { name: "token", type: "VARCHAR UNIQUE", note: "URL-safe random token" },
      { name: "form_id", type: "INTEGER FK", nullable: true, note: "→ forms.id" },
      { name: "message / is_used / expires_at", type: "TEXT / BOOL / TSTZ", note: "30-day validity" },
      { name: "created_by", type: "INTEGER FK", nullable: true, note: "→ users.id" },
    ],
  },
  {
    name: "forms",
    desc: "Dynamic form definitions with versioning.",
    cols: [
      { name: "id", type: "INTEGER PK", note: "" },
      { name: "name / description", type: "VARCHAR / TEXT", note: "" },
      { name: "template_type", type: "VARCHAR", note: "kyc | compliance | custom …" },
      { name: "version", type: "INTEGER", note: "Increments on each save" },
      { name: "is_published", type: "BOOLEAN", note: "Controls portal visibility" },
      { name: "fields", type: "JSON", note: "Array of field definitions" },
      { name: "created_by", type: "INTEGER FK", note: "→ users.id" },
    ],
  },
  {
    name: "tasks",
    desc: "Core task/work-item entity with SLA and parent-child support.",
    cols: [
      { name: "id", type: "INTEGER PK", note: "" },
      { name: "task_id", type: "VARCHAR UNIQUE", note: "e.g. TASK-2026-0001" },
      { name: "title / description", type: "VARCHAR / TEXT", note: "" },
      { name: "status", type: "VARCHAR", note: "draft | assigned | in_progress | under_review | approved | rejected | closed" },
      { name: "priority", type: "VARCHAR", note: "low | medium | high | critical" },
      { name: "due_date", type: "TIMESTAMPTZ", nullable: true, note: "" },
      { name: "form_id", type: "INTEGER FK", nullable: true, note: "→ forms.id" },
      { name: "parent_task_id", type: "INTEGER FK", nullable: true, note: "→ tasks.id (subtask)" },
      { name: "assigned_by_id", type: "INTEGER FK", nullable: true, note: "→ users.id" },
      { name: "department_id", type: "INTEGER FK", nullable: true, note: "→ departments.id" },
      { name: "sla_config_id", type: "INTEGER FK", nullable: true, note: "→ sla_configs.id" },
      { name: "form_data", type: "JSON", nullable: true, note: "" },
      { name: "rejection_reason", type: "TEXT", nullable: true, note: "" },
      { name: "sla_breached", type: "BOOLEAN", note: "Set by scheduler" },
    ],
  },
  {
    name: "task_vendor_assignments",
    desc: "Links tasks to vendors (many-to-many).",
    cols: [
      { name: "task_id", type: "INTEGER FK", note: "→ tasks.id" },
      { name: "vendor_id", type: "INTEGER FK", note: "→ vendors.id" },
      { name: "status", type: "VARCHAR", note: "assigned | completed" },
      { name: "assigned_at", type: "TIMESTAMPTZ", note: "" },
    ],
  },
  {
    name: "task_comments",
    desc: "Comments and attachments on tasks.",
    cols: [
      { name: "task_id", type: "INTEGER FK", note: "→ tasks.id" },
      { name: "user_id", type: "INTEGER FK", note: "→ users.id" },
      { name: "content", type: "TEXT", note: "" },
      { name: "mentions", type: "JSON", note: "Array of user IDs" },
    ],
  },
  {
    name: "sla_configs",
    desc: "SLA deadline configurations (one can be marked default).",
    cols: [
      { name: "name", type: "VARCHAR", note: "" },
      { name: "vendor_response_days", type: "INTEGER", note: "Default 7" },
      { name: "ops_review_days", type: "INTEGER", note: "Default 3" },
      { name: "legal_review_days", type: "INTEGER", note: "Default 5" },
      { name: "subtask_days", type: "INTEGER", note: "Default 3" },
      { name: "reminder_at_50_percent / 80_percent", type: "BOOLEAN", note: "Notification triggers" },
      { name: "escalate_on_breach", type: "BOOLEAN", note: "" },
      { name: "is_default", type: "BOOLEAN", note: "Only one row should be true" },
    ],
  },
  {
    name: "notifications",
    desc: "In-app notifications per user.",
    cols: [
      { name: "user_id", type: "INTEGER FK", note: "→ users.id" },
      { name: "type", type: "VARCHAR", note: "document_expiry | task_update | vendor_approved …" },
      { name: "title / message", type: "VARCHAR / TEXT", note: "" },
      { name: "entity_type / entity_id", type: "VARCHAR / INTEGER", nullable: true, note: "Linked record" },
      { name: "is_read", type: "BOOLEAN", note: "Default false" },
    ],
  },
  {
    name: "audit_logs",
    desc: "Immutable event trail for every significant action.",
    cols: [
      { name: "entity_type", type: "VARCHAR", note: "vendor | task | user | settings | role …" },
      { name: "entity_id", type: "INTEGER", note: "" },
      { name: "action", type: "VARCHAR", note: "created | updated | approved | rejected …" },
      { name: "user_id", type: "INTEGER FK", nullable: true, note: "→ users.id" },
      { name: "old_value / new_value", type: "TEXT (JSON)", nullable: true, note: "Before/after JSON" },
      { name: "ip_address", type: "VARCHAR", nullable: true, note: "" },
      { name: "description", type: "TEXT", note: "Human-readable summary" },
    ],
  },
  {
    name: "app_settings",
    desc: "Single-row global configuration — branding, SMTP, SSO, webhooks.",
    cols: [
      { name: "app_name / logo_url / favicon_url", type: "VARCHAR", nullable: true, note: "Branding" },
      { name: "primary_color / accent_color", type: "VARCHAR", note: "Hex, default #6366f1 / #06b6d4" },
      { name: "theme", type: "VARCHAR", note: "light | dark" },
      { name: "login_mode", type: "VARCHAR", note: "password | sso" },
      { name: "sso_enabled / sso_provider / sso_client_id …", type: "BOOL / VARCHAR", nullable: true, note: "SAML / OIDC" },
      { name: "smtp_enabled / smtp_host / smtp_port …", type: "BOOL / VARCHAR / INT", nullable: true, note: "Email delivery" },
      { name: "slack_webhook_url / ms_teams_webhook_url", type: "VARCHAR", nullable: true, note: "Messaging" },
      { name: "powerbi_enabled / powerbi_workspace_id …", type: "BOOL / VARCHAR", nullable: true, note: "Embedded BI" },
    ],
  },
  {
    name: "roles / role_permissions",
    desc: "Custom RBAC — roles with per-section permission toggles.",
    cols: [
      { name: "roles.name", type: "VARCHAR UNIQUE", note: "Slug, e.g. ops_team" },
      { name: "roles.display_name", type: "VARCHAR", note: "" },
      { name: "roles.is_system", type: "BOOLEAN", note: "System roles cannot be deleted" },
      { name: "role_permissions.role_name FK", type: "VARCHAR", note: "→ roles.name" },
      { name: "role_permissions.permission_key", type: "VARCHAR", note: "dashboard | vendors | tasks | reports …" },
      { name: "role_permissions.can_access", type: "BOOLEAN", note: "" },
    ],
  },
  {
    name: "escalation_matrices / escalation_levels",
    desc: "Multi-level escalation rules triggered by SLA breaches.",
    cols: [
      { name: "escalation_matrices.name / is_active", type: "VARCHAR / BOOL", note: "" },
      { name: "escalation_levels.matrix_id FK", type: "INTEGER", note: "→ escalation_matrices.id" },
      { name: "escalation_levels.level_number", type: "INTEGER", note: "1, 2, 3 …" },
      { name: "escalation_levels.threshold_hours", type: "INTEGER", note: "Hours overdue before triggering" },
      { name: "escalation_levels.action_type", type: "VARCHAR", note: "notify | reassign | both" },
      { name: "escalation_levels.assignee_user_ids / notify_user_ids", type: "JSON", note: "Array of user IDs" },
    ],
  },
  {
    name: "assignment_rules",
    desc: "Auto-assign tasks to users/teams based on conditions.",
    cols: [
      { name: "name / rule_type", type: "VARCHAR", note: "round_robin | load_balanced | skill_based" },
      { name: "conditions", type: "JSON", note: "e.g. {priority: high, category: new}" },
      { name: "user_pool", type: "JSON", note: "Array of user IDs to rotate through" },
      { name: "priority / last_assigned_index / is_active", type: "INT / INT / BOOL", note: "" },
    ],
  },
  {
    name: "workflow_templates / template_steps",
    desc: "Reusable task templates with ordered steps and dependencies.",
    cols: [
      { name: "workflow_templates.name / is_active", type: "VARCHAR / BOOL", note: "" },
      { name: "template_steps.template_id FK", type: "INTEGER", note: "→ workflow_templates.id" },
      { name: "template_steps.step_order", type: "INTEGER", note: "Execution order" },
      { name: "template_steps.depends_on", type: "JSON", note: "Array of step IDs to complete first" },
      { name: "template_steps.assigned_role", type: "VARCHAR", nullable: true, note: "" },
      { name: "template_steps.due_offset_days", type: "INTEGER", note: "Days from parent task start" },
    ],
  },
  {
    name: "saved_views",
    desc: "Per-user saved filter presets for Vendors and Tasks.",
    cols: [
      { name: "user_id FK", type: "INTEGER", note: "→ users.id" },
      { name: "entity_type", type: "VARCHAR", note: "vendor | task" },
      { name: "name", type: "VARCHAR", note: "" },
      { name: "filters", type: "JSON", note: "e.g. {status: approved, category: new}" },
    ],
  },
  {
    name: "webhook_configs",
    desc: "Outbound webhook endpoints with HMAC signing and per-event subscriptions.",
    cols: [
      { name: "url", type: "VARCHAR", note: "HTTPS target URL" },
      { name: "secret", type: "VARCHAR", nullable: true, note: "HMAC-SHA256 signing secret" },
      { name: "is_enabled", type: "BOOLEAN", note: "" },
      { name: "events", type: "JSON", note: "[portal_submission, document_expiry, vendor_approved …]" },
      { name: "created_by FK", type: "INTEGER", note: "→ users.id" },
    ],
  },
  {
    name: "report_schedules",
    desc: "Scheduled automated CSV report email jobs.",
    cols: [
      { name: "name / frequency", type: "VARCHAR", note: "daily | weekly | quarterly" },
      { name: "day_of_week / day_of_month", type: "INTEGER", nullable: true, note: "0=Mon for weekly, 1-28 for quarterly" },
      { name: "report_types", type: "JSON", note: "[vendors, tasks, audit]" },
      { name: "recipients", type: "JSON", note: "Array of email strings" },
      { name: "next_run_at / last_run_at", type: "TIMESTAMPTZ", nullable: true, note: "Managed by scheduler" },
    ],
  },
];

/* ── ROUTERS ─────────────────────────────────────────────────────────────── */
const ROUTERS = [
  { path: "/auth",              desc: "Login, logout, refresh, /me, token rotation" },
  { path: "/users",             desc: "CRUD users, invite, password change, list" },
  { path: "/vendors",           desc: "Full vendor lifecycle — CRUD, approve/reject, bulk actions, portal tokens, documents, saved views, risk score" },
  { path: "/forms",             desc: "Form builder CRUD, publish/unpublish, duplicate" },
  { path: "/tasks",             desc: "Task lifecycle, comments, attachments, vendor assignment, subtasks, bulk actions" },
  { path: "/departments",       desc: "Department CRUD and head assignment" },
  { path: "/notifications",     desc: "List, mark read, bulk read, document expiry check, unread count" },
  { path: "/audit",             desc: "List audit logs with entity/action/date filters, CSV export" },
  { path: "/settings",          desc: "GET/PATCH global app settings (branding, SMTP, SSO, Power BI, messaging). POST /messaging/test" },
  { path: "/dashboard",         desc: "Summary, task trends, SLA compliance, dept stats, vendor stats, recent activity, onboarding progress" },
  { path: "/analytics",         desc: "Vendor funnel, task velocity, SLA trend, dept performance, risk overview, summary" },
  { path: "/reports",           desc: "CSV/XLS export for vendors/tasks/audit, configurable chart visibility, report schedules, Power BI embed" },
  { path: "/report-schedules",  desc: "Automated report schedule CRUD, manual run-now, next-run calculation" },
  { path: "/roles",             desc: "Role CRUD, permissions GET/PUT per role" },
  { path: "/escalation",        desc: "Escalation matrix + level CRUD, manual trigger" },
  { path: "/assignment-rules",  desc: "Auto-assignment rule CRUD, enable/disable, test-match" },
  { path: "/workflow-templates",desc: "Template + step CRUD, apply template to task" },
  { path: "/saved-views",       desc: "Per-user vendor/task filter presets CRUD" },
  { path: "/vendor-portal",     desc: "Public endpoints: GET form by token, POST submit. No auth required." },
  { path: "/ocr",               desc: "POST /extract — extracts text from uploaded PDF/image using pdfplumber + Pillow" },
  { path: "/healthz",           desc: "Liveness probe. Returns {status: ok, timestamp}" },
];

const PAGES = [
  { path: "/dashboard",           desc: "Ops overview — KPI cards, task velocity chart, onboarding pipeline, vendor mix pie, dept bar" },
  { path: "/vendors",             desc: "Vendor list with filtering, saved views, bulk actions, risk badges, onboarding status" },
  { path: "/vendors/new",         desc: "Create vendor form" },
  { path: "/vendors/:id",         desc: "Vendor detail — overview, approval chain, documents, portal, comments, task list" },
  { path: "/tasks",               desc: "Task list with filters, bulk actions, priority/status badges" },
  { path: "/tasks/new",           desc: "Create task with vendor link, department, SLA config" },
  { path: "/tasks/:id",           desc: "Task detail — status stepper, subtasks, comments, attachments, SLA indicator" },
  { path: "/forms",               desc: "Form list — publish toggle, duplicate, delete" },
  { path: "/forms/:id",           desc: "Drag-and-drop form field builder with live preview" },
  { path: "/users",               desc: "User management — invite, edit, activate/deactivate, role assignment" },
  { path: "/departments",         desc: "Department CRUD with head assignment" },
  { path: "/analytics",           desc: "8 KPI cards + 7 charts: category, status, funnel, risk, dept, velocity, SLA trend" },
  { path: "/reports",             desc: "Vendor/task/audit CSV/XLS export + configurable report charts + schedule manager + Power BI embed" },
  { path: "/notifications",       desc: "In-app notification list, mark read, bulk read, manual expiry check" },
  { path: "/audit",               desc: "Full audit log with filter, entity detail expand" },
  { path: "/escalation",          desc: "Escalation matrix + level configuration" },
  { path: "/assignment-rules",    desc: "Auto-assignment rule builder with condition editor" },
  { path: "/workflow-templates",  desc: "Template builder with ordered steps and dependency DAG" },
  { path: "/settings",            desc: "9-tab settings: Branding, System, Login/SSO, Landing, Power BI, Email, Roles, Messaging, Webhooks, SLA" },
  { path: "/help",                desc: "User manual with 14 topic sections and keyword search" },
  { path: "/profile",             desc: "User profile — edit display name, change password, view recent activity" },
  { path: "/developer",           desc: "This page — developer setup guide and architecture reference" },
  { path: "/vendor-portal/:token",desc: "Public self-service portal — no login required" },
];

/* ── API EXPLORER COMPONENT ──────────────────────────────────────────────── */
const METHOD_COLORS: Record<string, string> = {
  GET:    "bg-blue-500/15 text-blue-400 border-blue-500/30",
  POST:   "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  PUT:    "bg-amber-500/15 text-amber-400 border-amber-500/30",
  PATCH:  "bg-orange-500/15 text-orange-400 border-orange-500/30",
  DELETE: "bg-rose-500/15 text-rose-400 border-rose-500/30",
};

function ApiExplorer() {
  const [selected, setSelected] = useState(0);
  const [pathOverride, setPathOverride] = useState("");
  const [body, setBody] = useState("");
  const [response, setResponse] = useState<{ status: number; data: string; ms: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState("");

  const endpoint = EXPLORER_ENDPOINTS[selected];

  useEffect(() => {
    setPathOverride(endpoint.path);
    setBody(("bodyTemplate" in endpoint ? endpoint.bodyTemplate : "") as string ?? "");
    setResponse(null);
  }, [selected]);

  const groups = [...new Set(EXPLORER_ENDPOINTS.map(e => e.group))];

  const filtered = filter.trim()
    ? EXPLORER_ENDPOINTS.filter(e =>
        e.name.toLowerCase().includes(filter.toLowerCase()) ||
        e.path.toLowerCase().includes(filter.toLowerCase()) ||
        e.group.toLowerCase().includes(filter.toLowerCase())
      )
    : EXPLORER_ENDPOINTS;

  const sendRequest = async () => {
    setLoading(true);
    const token = localStorage.getItem("vendora_access");
    const t0 = performance.now();
    try {
      const opts: RequestInit = {
        method: endpoint.method,
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      };
      if (endpoint.body && body.trim()) opts.body = body;
      const res = await fetch(`${BASE_URL}${pathOverride}`, opts);
      const ms = Math.round(performance.now() - t0);
      let text = await res.text();
      try { text = JSON.stringify(JSON.parse(text), null, 2); } catch { /* not JSON */ }
      setResponse({ status: res.status, data: text, ms });
    } catch (e: any) {
      setResponse({ status: 0, data: e?.message ?? "Network error", ms: Math.round(performance.now() - t0) });
    } finally {
      setLoading(false);
    }
  };

  const statusColor = (s: number) => {
    if (s >= 200 && s < 300) return "text-emerald-400";
    if (s >= 400) return "text-rose-400";
    return "text-amber-400";
  };

  return (
    <div className="flex gap-4 h-[calc(100vh-240px)] min-h-[500px]">
      {/* Endpoint list */}
      <div className="w-56 shrink-0 flex flex-col border border-border rounded-xl overflow-hidden">
        <div className="p-2.5 border-b border-border">
          <div className="flex items-center gap-1.5 bg-muted/30 border border-border rounded px-2 py-1">
            <Search className="w-3 h-3 text-muted-foreground shrink-0" />
            <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Filter endpoints..." className="text-[11px] bg-transparent outline-none flex-1 placeholder:text-muted-foreground" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto py-1">
          {(filter.trim() ? [""] : groups).map(group => (
            <div key={group}>
              {!filter.trim() && group && (
                <p className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-wider px-3 py-1.5">{group}</p>
              )}
              {(filter.trim() ? filtered : EXPLORER_ENDPOINTS.filter(e => e.group === group)).map(ep => {
                const idx = EXPLORER_ENDPOINTS.indexOf(ep);
                return (
                  <button
                    key={idx}
                    onClick={() => setSelected(idx)}
                    className={cn(
                      "w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors",
                      idx === selected ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted/20"
                    )}
                  >
                    <span className={cn("text-[9px] font-bold border rounded px-1 py-0.5 shrink-0 font-mono", METHOD_COLORS[ep.method])}>
                      {ep.method}
                    </span>
                    <span className="truncate">{ep.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Request + Response */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        {/* Request */}
        <div className="border border-border rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className={cn("text-[10px] font-bold border rounded px-1.5 py-1 font-mono shrink-0", METHOD_COLORS[endpoint.method])}>
              {endpoint.method}
            </span>
            <Input
              value={pathOverride}
              onChange={e => setPathOverride(e.target.value)}
              className="h-8 font-mono text-xs flex-1"
            />
            <Button size="sm" className="gap-1.5 h-8 shrink-0" onClick={sendRequest} disabled={loading}>
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Send
            </Button>
          </div>
          {endpoint.body && (
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground">Request Body (JSON)</Label>
              <textarea
                value={body}
                onChange={e => setBody(e.target.value)}
                rows={4}
                className="w-full font-mono text-xs border border-border rounded-lg px-3 py-2 bg-background resize-y outline-none focus:ring-1 focus:ring-primary"
                placeholder='{"key": "value"}'
              />
            </div>
          )}
          <p className="text-[10px] text-muted-foreground">
            Auth header auto-filled from your current session token.
          </p>
        </div>

        {/* Response */}
        <div className="flex-1 border border-border rounded-xl overflow-hidden flex flex-col">
          <div className="flex items-center gap-3 px-4 py-2 border-b border-border bg-muted/20 shrink-0">
            <span className="text-xs font-medium text-muted-foreground">Response</span>
            {response && (
              <>
                <span className={cn("text-xs font-bold font-mono", statusColor(response.status))}>
                  {response.status || "ERR"}
                </span>
                <span className="text-[10px] text-muted-foreground">{response.ms}ms</span>
                <button onClick={() => setResponse(null)} className="ml-auto text-muted-foreground hover:text-foreground">
                  <RotateCcw className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {!response && !loading && (
              <p className="text-xs text-muted-foreground/50 text-center pt-8">Hit Send to see the response here.</p>
            )}
            {loading && (
              <div className="flex items-center justify-center pt-8 gap-2 text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-xs">Sending request…</span>
              </div>
            )}
            {response && !loading && (
              <pre className="font-mono text-xs text-foreground/85 whitespace-pre-wrap break-all leading-relaxed">{response.data}</pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── COMPONENT ───────────────────────────────────────────────────────────── */
export default function DeveloperPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === "super_admin";

  const [activeSection, setActiveSection] = useState("overview");
  const [search, setSearch] = useState("");

  // CMS state
  const [editMode, setEditMode] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [customSections, setCustomSections] = useState<{ id: string; title: string; body: string }[]>([]);
  const [titleOverrides, setTitleOverrides] = useState<Record<string, string>>({});
  const [descriptionOverrides, setDescriptionOverrides] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveOk, setSaveOk] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [newSec, setNewSec] = useState({ title: "", body: "" });
  const [editCustom, setEditCustom] = useState<{ id: string; title: string; body: string } | null>(null);
  const [editTarget, setEditTarget] = useState<{ id: string; title: string; description: string } | null>(null);

  // Changelog state
  const [changelog, setChangelog] = useState<{ id: string; version: string; date: string; category: string; title: string; description: string }[]>([]);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<any>(null);
  const [entryForm, setEntryForm] = useState({ version: "", date: new Date().toISOString().slice(0, 10), category: "new", title: "", description: "" });

  useEffect(() => {
    apiFetch("/settings/cms/developer").then(d => {
      if (d?.hiddenIds) setHiddenIds(new Set(d.hiddenIds));
      if (d?.titleOverrides) setTitleOverrides(d.titleOverrides ?? {});
      if (d?.descriptionOverrides) setDescriptionOverrides(d.descriptionOverrides ?? {});
      if (d?.customSections) setCustomSections(d.customSections ?? []);
      if (d?.changelog) setChangelog(d.changelog ?? []);
    }).catch(() => {});
  }, []);

  const saveCms = async () => {
    setSaving(true);
    try {
      await apiFetch("/settings/cms/developer", {
        method: "PUT",
        body: JSON.stringify({ hiddenIds: [...hiddenIds], titleOverrides, descriptionOverrides, customSections, changelog }),
      });
      setSaveOk(true);
      setTimeout(() => setSaveOk(false), 2000);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const toggleHidden = (id: string) => {
    // Never allow hiding api_explorer
    if (id === "api_explorer") return;
    setHiddenIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };

  const saveEditTarget = () => {
    if (!editTarget) return;
    setTitleOverrides(t => ({ ...t, [editTarget.id]: editTarget.title }));
    if (editTarget.description.trim()) {
      setDescriptionOverrides(d => ({ ...d, [editTarget.id]: editTarget.description }));
    } else {
      setDescriptionOverrides(d => { const n = { ...d }; delete n[editTarget.id]; return n; });
    }
    setEditTarget(null);
  };

  const handleAddSection = () => {
    if (!newSec.title.trim()) return;
    setCustomSections(s => [...s, { id: `custom_${Date.now()}`, title: newSec.title, body: newSec.body }]);
    setNewSec({ title: "", body: "" });
    setAddOpen(false);
  };

  const visibleBuiltin = editMode ? SECTIONS : SECTIONS.filter(s => !hiddenIds.has(s.id));
  const visibleCustom = editMode ? customSections : customSections;

  const navItems = [...visibleBuiltin, ...visibleCustom.map(c => ({ id: c.id, icon: Star, label: c.title }))].filter(s =>
    !search || s.label.toLowerCase().includes(search.toLowerCase())
  );

  const currentCustom = customSections.find(c => c.id === activeSection);

  return (
    <Layout>
      <PageHeader
        title="Developer Guide"
        subtitle="Setup, architecture reference, database schema, and component catalogue"
        action={
          isAdmin ? (
            <div className="flex items-center gap-2">
              {editMode && (
                <>
                  {activeSection === "changelog" && (
                    <Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs" onClick={() => { setEditEntry(null); setEntryForm({ version: "", date: new Date().toISOString().slice(0, 10), category: "new", title: "", description: "" }); setChangelogOpen(true); }}>
                      <Plus className="w-3 h-3" /> Add Entry
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs" onClick={() => setAddOpen(true)}>
                    <Plus className="w-3 h-3" /> Add Section
                  </Button>
                  <Button size="sm" className="gap-1.5 h-8 text-xs" onClick={saveCms} disabled={saving}>
                    {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : saveOk ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <Save className="w-3 h-3" />}
                    {saveOk ? "Saved!" : "Save Changes"}
                  </Button>
                </>
              )}
              <Button size="sm" variant={editMode ? "default" : "outline"} className="gap-1.5 h-8 text-xs" onClick={() => setEditMode(v => !v)}>
                <Pencil className="w-3 h-3" />
                {editMode ? "Exit Edit" : "Customise"}
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="flex h-[calc(100vh-120px)] overflow-hidden">
        {/* TOC sidebar */}
        <div className="w-52 shrink-0 border-r border-border flex flex-col">
          <div className="p-3 border-b border-border">
            <div className="flex items-center gap-2 bg-muted/30 border border-border rounded-lg px-2.5 py-1.5">
              <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search..."
                className="text-xs bg-transparent outline-none flex-1 placeholder:text-muted-foreground"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto py-2">
            {navItems.map(s => {
              const isHidden = hiddenIds.has(s.id);
              const isCustom = customSections.some(c => c.id === s.id);
              return (
                <div key={s.id} className="flex items-center group/nav">
                  <button
                    onClick={() => { setActiveSection(s.id); setSearch(""); }}
                    className={cn(
                      "flex-1 flex items-center gap-2.5 px-3 py-2 text-left text-xs border-l-2 transition-colors",
                      activeSection === s.id
                        ? "bg-primary/10 text-primary border-l-primary"
                        : isHidden
                          ? "text-muted-foreground/40 hover:bg-muted/20 border-l-transparent line-through"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/30 border-l-transparent"
                    )}
                  >
                    <s.icon className={cn("w-3.5 h-3.5 shrink-0", isCustom && "text-amber-400")} />
                    <span className="font-medium truncate">{titleOverrides[s.id] ?? s.label}</span>
                  </button>
                  {editMode && !isCustom && s.id !== "api_explorer" && (
                    <div className="flex shrink-0 pr-1 gap-0.5 opacity-0 group-hover/nav:opacity-100 transition-opacity">
                      <button onClick={() => toggleHidden(s.id)} className="p-1 rounded hover:bg-muted text-muted-foreground" title={isHidden ? "Show" : "Hide"}>
                        {isHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      </button>
                      <button
                        onClick={() => setEditTarget({ id: s.id, title: titleOverrides[s.id] ?? s.label, description: descriptionOverrides[s.id] ?? "" })}
                        className="p-1 rounded hover:bg-muted text-muted-foreground"
                        title="Edit title & description"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  {editMode && isCustom && (
                    <div className="flex shrink-0 pr-1 gap-0.5 opacity-0 group-hover/nav:opacity-100 transition-opacity">
                      <button onClick={() => setEditCustom({ id: s.id, title: s.label, body: customSections.find(c=>c.id===s.id)?.body ?? "" })} className="p-1 rounded hover:bg-muted text-muted-foreground"><Pencil className="w-3 h-3" /></button>
                      <button onClick={() => setCustomSections(cs => cs.filter(c => c.id !== s.id))} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive"><X className="w-3 h-3" /></button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-3xl space-y-4">
            {/* Description override banner */}
            {descriptionOverrides[activeSection] && !currentCustom && (
              <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-muted/30 border border-border/60 -mb-1">
                <BookOpen className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
                <p className="text-sm text-muted-foreground">{descriptionOverrides[activeSection]}</p>
              </div>
            )}

            {/* ── OVERVIEW ── */}
            {activeSection === "overview" && (
              <>
                <Section title="Platform Overview">
                  <p className="text-muted-foreground leading-relaxed">
                    <strong>VendoraFlow</strong> is a full-stack Vendor Onboarding & Task Lifecycle Management platform. It is built as a <strong>pnpm monorepo</strong> containing a FastAPI Python backend, a React + Vite TypeScript frontend, a shared OpenAPI spec, generated API client libraries (Zod + React Query hooks), and a Drizzle ORM schema library.
                  </p>
                  <SubSection title="Tech Stack">
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      {[
                        ["Backend",    "Python 3.11, FastAPI 0.115, SQLAlchemy 2.0, Uvicorn, APScheduler"],
                        ["Frontend",   "React 18, Vite 7, TypeScript, Tailwind CSS v4, Radix UI, Recharts, Wouter, Zustand, TanStack Query"],
                        ["Database",   "PostgreSQL 15+ (20 tables, all managed via SQLAlchemy auto-create)"],
                        ["Auth",       "JWT (HS256) — 60-min access tokens, 30-day refresh tokens, bcrypt passwords"],
                        ["API Client", "Orval codegen from OpenAPI spec → Zod schemas + React Query hooks in @workspace/api-client-react"],
                        ["Build",      "pnpm workspaces, TypeScript project references, Vite builds"],
                        ["Routing",    "Nginx-style path-based reverse proxy — /api → FastAPI, / → Vite dev server"],
                        ["Scheduler",  "APScheduler BackgroundScheduler: expiry (24h), escalation (30min), reports (1h)"],
                      ].map(([k, v]) => (
                        <div key={k} className="bg-muted/20 rounded-lg p-3 border border-border/50">
                          <p className="font-semibold text-foreground mb-1">{k}</p>
                          <p className="text-muted-foreground leading-snug">{v}</p>
                        </div>
                      ))}
                    </div>
                  </SubSection>
                  <SubSection title="Repository Structure">
                    <CodeBlock lang="text">{`
vendoraflow/
├── artifacts/
│   ├── api-server/            # FastAPI backend
│   │   ├── app/
│   │   │   ├── main.py        # App factory, CORS, scheduler, seed
│   │   │   ├── models.py      # 24 SQLAlchemy ORM models
│   │   │   ├── schemas.py     # Pydantic request/response schemas
│   │   │   ├── database.py    # Engine, SessionLocal, Base
│   │   │   ├── auth.py        # JWT helpers, bcrypt, get_current_user
│   │   │   ├── utils.py       # Webhook, Slack, Teams, audit helpers
│   │   │   └── routers/       # 21 FastAPI router modules
│   │   ├── requirements.txt
│   │   └── run.py             # Uvicorn entry point (4 workers)
│   │
│   └── vendora-flow/          # React frontend
│       ├── src/
│       │   ├── App.tsx         # Route definitions (wouter)
│       │   ├── pages/          # 22 page components
│       │   ├── components/     # layout, ui/, global-search, auth-provider
│       │   └── lib/            # auth.ts (Zustand), theme.ts (CSS vars)
│       └── vite.config.ts
│
├── lib/
│   ├── api-spec/              # openapi.yaml — source of truth for API contract
│   ├── api-client-react/      # Orval-generated hooks + Zod schemas
│   ├── api-zod/               # Zod schema-only package
│   └── db/                    # Drizzle ORM schema (PostgreSQL)
│
├── scripts/                   # Shared utility scripts
└── pnpm-workspace.yaml        # Workspace catalogue + version pins
                    `}</CodeBlock>
                  </SubSection>
                </Section>
              </>
            )}

            {/* ── PREREQUISITES ── */}
            {activeSection === "prereqs" && (
              <Section title="Prerequisites">
                <div className="overflow-x-auto rounded-lg border border-border/50">
                  <table className="w-full text-[12px]">
                    <thead>
                      <tr className="bg-muted/20 border-b border-border/50">
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground">Tool</th>
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground">Version</th>
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground">Purpose</th>
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground">Install</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ["Node.js", "≥ 20 LTS", "Frontend build, pnpm", "nodejs.org"],
                        ["pnpm", "≥ 9", "Monorepo package manager", "npm i -g pnpm"],
                        ["Python", "3.11+", "FastAPI backend", "python.org"],
                        ["pip", "bundled with Python", "Python packages", "—"],
                        ["PostgreSQL", "15+", "Primary database", "postgresql.org"],
                        ["Git", "any", "Version control", "git-scm.com"],
                        ["(optional) psql", "any", "DB inspection / migrations", "bundled with Postgres"],
                      ].map(([t, v, p, i]) => (
                        <TableRow key={t} cols={[t, <Badge color="blue">{v}</Badge>, p, <Code>{i}</Code>]} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}

            {/* ── SETUP ── */}
            {activeSection === "setup" && (
              <Section title="Local Setup">
                <SubSection title="1. Clone the repository">
                  <CodeBlock>{`
git clone https://github.com/your-org/vendoraflow.git
cd vendoraflow
                  `}</CodeBlock>
                </SubSection>

                <SubSection title="2. Install frontend dependencies">
                  <CodeBlock>{`
pnpm install
                  `}</CodeBlock>
                  <p className="text-xs text-muted-foreground">Installs all workspace packages declared in <Code>pnpm-workspace.yaml</Code> including the React app, shared API client, and codegen tools.</p>
                </SubSection>

                <SubSection title="3. Install backend dependencies">
                  <CodeBlock>{`
cd artifacts/api-server
pip install -r requirements.txt
cd ../..
                  `}</CodeBlock>
                  <p className="text-xs text-muted-foreground">Key packages: fastapi, uvicorn[standard], sqlalchemy, psycopg2-binary, pyjwt, bcrypt, apscheduler, pdfplumber, Pillow.</p>
                </SubSection>

                <SubSection title="4. Create a PostgreSQL database">
                  <CodeBlock lang="sql">{`
psql -U postgres
CREATE DATABASE vendoraflow;
CREATE USER vendora WITH ENCRYPTED PASSWORD 'yourpassword';
GRANT ALL PRIVILEGES ON DATABASE vendoraflow TO vendora;
\q
                  `}</CodeBlock>
                </SubSection>

                <SubSection title="5. Set environment variables">
                  <p className="text-xs text-muted-foreground mb-2">Create a <Code>.env</Code> file in the project root (or export variables in your shell):</p>
                  <CodeBlock lang="env">{`
# Required — PostgreSQL connection string
DATABASE_URL=postgresql://vendora:yourpassword@localhost:5432/vendoraflow

# Required — JWT signing secret (use a long random string in production)
SESSION_SECRET=your-super-secret-key-minimum-32-chars

# Backend port (default 8080)
PORT=8080

# Frontend (set by Replit automatically; set manually for local dev)
BASE_PATH=/
                  `}</CodeBlock>
                </SubSection>

                <SubSection title="6. Start the API server">
                  <CodeBlock>{`
cd artifacts/api-server
python run.py
# Server starts on http://localhost:8080
# Tables are auto-created on first start
# Seed data (admin user + sample vendors) is inserted automatically
                  `}</CodeBlock>
                  <div className="mt-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
                    <AlertTriangle className="w-3.5 h-3.5 inline mr-1.5" />
                    All 24 database tables are created automatically via <Code>Base.metadata.create_all(engine)</Code> in <Code>main.py</Code>. No migration tool is required for a fresh install.
                  </div>
                </SubSection>

                <SubSection title="7. Start the frontend dev server">
                  <CodeBlock>{`
# In a new terminal from project root
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/vendora-flow run dev
# Open http://localhost:5173
                  `}</CodeBlock>
                </SubSection>

                <SubSection title="8. (Optional) Regenerate API client after spec changes">
                  <CodeBlock>{`
pnpm --filter @workspace/api-spec run codegen
# Regenerates:
#   lib/api-client-react/src/generated/  (React Query hooks)
#   lib/api-zod/src/generated/           (Zod schemas)
                  `}</CodeBlock>
                </SubSection>

                <SubSection title="Default login credentials">
                  <div className="overflow-x-auto rounded-lg border border-border/50">
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="bg-muted/20 border-b border-border/50">
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">User</th>
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Email</th>
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Password</th>
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Role</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          ["Admin",    "admin@vendoraflow.com",    "Admin@123",  "super_admin"],
                          ["Ops",      "ops@vendoraflow.com",      "Pass@123",   "ops_team"],
                          ["Legal",    "legal@vendoraflow.com",    "Pass@123",   "legal"],
                          ["Finance",  "finance@vendoraflow.com",  "Pass@123",   "finance"],
                          ["Security", "security@vendoraflow.com", "Pass@123",   "security"],
                          ["IT",       "it@vendoraflow.com",       "Pass@123",   "it"],
                        ].map(([n, e, p, r]) => (
                          <TableRow key={e} cols={[n, <Code>{e}</Code>, <Code>{p}</Code>, <Badge color={r === "super_admin" ? "red" : "blue"}>{r}</Badge>]} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </SubSection>
              </Section>
            )}

            {/* ── ENV VARS ── */}
            {activeSection === "envvars" && (
              <Section title="Environment Variables">
                <div className="overflow-x-auto rounded-lg border border-border/50">
                  <table className="w-full text-[12px]">
                    <thead>
                      <tr className="bg-muted/20 border-b border-border/50">
                        <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Variable</th>
                        <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Required</th>
                        <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Default</th>
                        <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ["DATABASE_URL",    true,  "none",    "PostgreSQL DSN — postgresql://user:pass@host:port/db"],
                        ["SESSION_SECRET",  true,  "vendoraflow-secret-key-change-in-prod", "JWT HS256 signing key. Must be long and random in prod."],
                        ["PORT",            true,  "8080",    "HTTP port for Uvicorn (API) or Vite (frontend)"],
                        ["BASE_PATH",       true,  "/",       "URL base path prefix for the frontend (e.g. / or /app)"],
                        ["NODE_ENV",        false, "development", "Set to production in deployed builds"],
                        ["REPL_ID",         false, "none",    "Replit-specific. Enables Cartographer plugin in Vite when set."],
                      ].map(([k, req, def, desc]) => (
                        <TableRow key={k as string} cols={[
                          <Code>{k as string}</Code>,
                          req ? <Badge color="red">Required</Badge> : <Badge color="gray">Optional</Badge>,
                          <code className="font-mono text-[11px] text-muted-foreground">{def as string}</code>,
                          <span className="text-muted-foreground">{desc as string}</span>,
                        ]} />
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-3 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs text-blue-400">
                  <strong>Replit users:</strong> All variables are managed in the Replit Secrets panel. <Code>DATABASE_URL</Code> is provisioned automatically when you add the PostgreSQL integration. <Code>SESSION_SECRET</Code> is the only secret you need to set manually.
                </div>
              </Section>
            )}

            {/* ── SCHEMA ── */}
            {activeSection === "schema" && (
              <Section title="Database Schema — 24 Tables">
                <p className="text-xs text-muted-foreground mb-4">
                  All tables are created automatically by SQLAlchemy's <Code>Base.metadata.create_all(engine)</Code> on server startup. No migration tool is required for a fresh database. For schema changes on an existing database, run <Code>ALTER TABLE</Code> statements manually or use Drizzle's <Code>pnpm --filter @workspace/db run push</Code>.
                </p>
                <div className="space-y-4">
                  {TABLES.map(t => (
                    <SubSection key={t.name} title={t.name}>
                      <p className="text-xs text-muted-foreground mb-1">{t.desc}</p>
                      <SchemaTable columns={t.cols} />
                    </SubSection>
                  ))}
                </div>
              </Section>
            )}

            {/* ── BACKEND ── */}
            {activeSection === "backend" && (
              <Section title="Backend Architecture">
                <SubSection title="API Server entry point">
                  <p className="text-xs text-muted-foreground">
                    <Code>artifacts/api-server/run.py</Code> starts Uvicorn with <strong>4 workers</strong>, uvloop, and httptools. All routes are prefixed with <Code>/api</Code>. The reverse proxy maps <Code>/api/*</Code> → FastAPI on port 8080.
                  </p>
                  <CodeBlock lang="text">{`
app/main.py
  ├── CORS: allow_origins=["*"] in dev
  ├── Base.metadata.create_all(engine)   ← auto-creates all tables
  ├── seed_initial_data()                ← idempotent seed on every start
  ├── include_router(×21)
  └── start_scheduler()                  ← APScheduler background jobs
                  `}</CodeBlock>
                </SubSection>
                <SubSection title="API Routers (21 modules)">
                  <div className="overflow-x-auto rounded-lg border border-border/50">
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="bg-muted/20 border-b border-border/50">
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Prefix</th>
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Endpoints & Responsibilities</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ROUTERS.map(r => (
                          <TableRow key={r.path} cols={[<Code>{r.path}</Code>, <span className="text-muted-foreground">{r.desc}</span>]} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </SubSection>
                <SubSection title="Request/Response pattern">
                  <p className="text-xs text-muted-foreground">Every route follows the same pattern:</p>
                  <CodeBlock lang="python">{`
@router.post("/", response_model=schemas.VendorOut, status_code=201)
def create_vendor(
    body: schemas.CreateVendorBody,       # Pydantic validation
    current_user = Depends(get_current_user),  # JWT auth guard
    db: Session = Depends(get_db),        # DB session injection
):
    ...
                  `}</CodeBlock>
                </SubSection>
                <SubSection title="Authentication guard">
                  <p className="text-xs text-muted-foreground">
                    <Code>get_current_user</Code> in <Code>auth.py</Code> decodes the Bearer JWT, looks up the user by <Code>sub</Code> (user ID), checks <Code>status == active</Code>, and returns the <Code>User</Code> ORM object. Throws <Code>401</Code> on expiry or invalid signature.
                  </p>
                </SubSection>
                <SubSection title="Webhook delivery">
                  <p className="text-xs text-muted-foreground">
                    <Code>send_webhook()</Code> in <Code>utils.py</Code> uses Python's built-in <Code>urllib</Code> (no requests/httpx). It signs the JSON body with HMAC-SHA256 using the webhook secret and sends a POST to each enabled <Code>webhook_configs</Code> row subscribed to that event. Timeout is 5 seconds per delivery.
                  </p>
                </SubSection>
              </Section>
            )}

            {/* ── FRONTEND ── */}
            {activeSection === "frontend" && (
              <Section title="Frontend Architecture">
                <SubSection title="Routing">
                  <p className="text-xs text-muted-foreground">Uses <strong>Wouter</strong> (lightweight React router). All routes are defined in <Code>src/App.tsx</Code>. Authenticated routes are wrapped in <Code>&lt;RequireAuth&gt;</Code> which redirects to <Code>/login</Code> when the Zustand auth store has no token.</p>
                </SubSection>
                <SubSection title="State management">
                  <p className="text-xs text-muted-foreground">
                    <strong>Zustand</strong> stores: <Code>useAuthStore</Code> (user, isAuthenticated, login/logout) and <Code>useThemeStore</Code> (theme toggle, branding color application). All server state is managed by <strong>TanStack Query</strong> via the generated hooks in <Code>@workspace/api-client-react</Code>.
                  </p>
                </SubSection>
                <SubSection title="API communication">
                  <CodeBlock lang="typescript">{`
// All API calls go through generated hooks — example:
import { useListVendors, useCreateVendor } from "@workspace/api-client-react";

const { data, isLoading } = useListVendors({ page: 1, limit: 20 });
const create = useCreateVendor();
await create.mutateAsync({ data: { companyName: "Acme" } });
                  `}</CodeBlock>
                  <p className="text-xs text-muted-foreground">The auth token getter is registered once in <Code>AuthProvider</Code> so all generated fetch calls automatically include <Code>Authorization: Bearer &lt;token&gt;</Code>.</p>
                </SubSection>
                <SubSection title="Branding / theming">
                  <p className="text-xs text-muted-foreground">
                    <Code>lib/theme.ts</Code> exposes <Code>applyBrandingColors(primaryHex, accentHex)</Code> which converts hex to <Code>h s% l%</Code> and sets <Code>--primary</Code>, <Code>--accent</Code>, <Code>--ring</Code>, and <Code>--sidebar-primary</Code> CSS variables on <Code>document.documentElement</Code>. Called on every login (via <Code>AuthProvider</Code>) and on every branding save in Settings.
                  </p>
                </SubSection>
                <SubSection title="All pages (23 routes)">
                  <div className="overflow-x-auto rounded-lg border border-border/50">
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="bg-muted/20 border-b border-border/50">
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Route</th>
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {PAGES.map(p => (
                          <TableRow key={p.path} cols={[<Code>{p.path}</Code>, <span className="text-muted-foreground">{p.desc}</span>]} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </SubSection>
              </Section>
            )}

            {/* ── LIBS ── */}
            {activeSection === "libs" && (
              <Section title="Shared Libraries">
                <SubSection title="@workspace/api-spec (lib/api-spec)">
                  <p className="text-xs text-muted-foreground">
                    The <strong>OpenAPI 3.1 specification</strong> (<Code>openapi.yaml</Code>) is the single source of truth for the API contract. It defines all request/response schemas, authentication, and path operations. Run <Code>pnpm --filter @workspace/api-spec run codegen</Code> after any spec change.
                  </p>
                </SubSection>
                <SubSection title="@workspace/api-client-react (lib/api-client-react)">
                  <p className="text-xs text-muted-foreground">
                    Auto-generated by <strong>Orval</strong> from the OpenAPI spec. Contains:
                  </p>
                  <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-1 mt-1">
                    <li>TanStack Query hooks for every endpoint (e.g. <Code>useListVendors</Code>, <Code>useCreateTask</Code>)</li>
                    <li>Zod schemas for every request/response type</li>
                    <li><Code>custom-fetch.ts</Code> — wraps <Code>fetch</Code> to prepend <Code>BASE_URL</Code> and inject the auth token via the registered getter</li>
                  </ul>
                </SubSection>
                <SubSection title="@workspace/api-zod (lib/api-zod)">
                  <p className="text-xs text-muted-foreground">Zod-only package (no React dependency). Useful for server-side validation or non-React consumers of the API types.</p>
                </SubSection>
                <SubSection title="@workspace/db (lib/db)">
                  <p className="text-xs text-muted-foreground">
                    <strong>Drizzle ORM</strong> schema library for PostgreSQL. Can push schema changes to the database with <Code>pnpm --filter @workspace/db run push</Code>. Used as an alternative/complement to the SQLAlchemy models in the Python backend.
                  </p>
                </SubSection>
              </Section>
            )}

            {/* ── AUTH ── */}
            {activeSection === "auth" && (
              <Section title="Authentication Flow">
                <SubSection title="Login flow">
                  <CodeBlock lang="text">{`
1. POST /api/auth/login  { email, password }
   ├── Verify password with bcrypt.checkpw
   ├── Create access token (JWT HS256, 60 min, sub=user_id, role=user.role)
   ├── Create refresh token (JWT, 30 days, stored in refresh_tokens table)
   └── Return { accessToken, refreshToken, user }

2. Frontend stores tokens in localStorage:
   localStorage.setItem("vendora_access", accessToken)
   localStorage.setItem("vendora_refresh", refreshToken)

3. All API requests include:
   Authorization: Bearer <accessToken>

4. Token refresh:
   POST /api/auth/refresh  { refreshToken }
   └── Returns new accessToken (old refresh token is revoked, new one issued)

5. Logout:
   POST /api/auth/logout
   └── Deletes refresh token row from DB
                  `}</CodeBlock>
                </SubSection>
                <SubSection title="JWT payload">
                  <CodeBlock lang="json">{`
// Access token payload
{
  "sub": "1",          // user_id as string
  "role": "ops_team",
  "exp": 1714000000,   // UTC epoch
  "type": "access"
}

// Refresh token payload
{
  "sub": "1",
  "exp": 1716592000,
  "type": "refresh",
  "jti": "a1b2c3..."   // unique nonce
}
                  `}</CodeBlock>
                </SubSection>
                <SubSection title="Route protection">
                  <p className="text-xs text-muted-foreground">
                    Every protected endpoint uses <Code>Depends(get_current_user)</Code> which extracts the Bearer token, decodes it with <Code>SESSION_SECRET</Code>, and queries the user. Returns <Code>401</Code> if expired, invalid, or the user is inactive.
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    The vendor portal endpoints (<Code>/vendor-portal/</Code>) are <strong>public</strong> — they accept a URL token parameter instead of a JWT.
                  </p>
                </SubSection>
              </Section>
            )}

            {/* ── SCHEDULER ── */}
            {activeSection === "scheduler" && (
              <Section title="Background Jobs (APScheduler)">
                <p className="text-xs text-muted-foreground mb-3">
                  <Code>start_scheduler()</Code> in <Code>main.py</Code> starts a <Code>BackgroundScheduler</Code> (thread-based) after app startup. Three recurring jobs are registered:
                </p>
                <div className="space-y-3">
                  {[
                    {
                      id: "expiry_checks",
                      interval: "Every 24 hours",
                      color: "amber",
                      desc: "Scans all vendor_documents with an expiry_date. For each document expiring within the configured look-ahead window, creates an in-app notification and fires Slack/Teams/webhook/email alerts.",
                    },
                    {
                      id: "escalation_checks",
                      interval: "Every 30 minutes",
                      color: "red",
                      desc: "Queries all open tasks past their SLA deadline. For each matching escalation_level, fires the configured action (notify, reassign, or both) and marks the task sla_breached=true.",
                    },
                    {
                      id: "report_schedules",
                      interval: "Every 1 hour",
                      color: "blue",
                      desc: "Checks report_schedules rows where next_run_at <= now. For each due schedule, generates CSV data for the configured report_types and emails them to the recipients list via SMTP. Updates last_run_at and next_run_at.",
                    },
                  ].map(j => (
                    <div key={j.id} className="border border-border/60 rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Code>{j.id}</Code>
                        <Badge color={j.color as any}>{j.interval}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{j.desc}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5 inline mr-1.5" />
                  The scheduler runs in-process. In a multi-worker setup (4 Uvicorn workers) only worker 0 should start the scheduler — the current implementation starts it per-process, so jobs may fire multiple times. For production, consider moving to a dedicated worker or using a distributed lock.
                </div>
              </Section>
            )}

            {/* ── WORKFLOW ── */}
            {activeSection === "workflow" && (
              <Section title="Development Workflow">
                <SubSection title="Making API changes">
                  <ol className="space-y-2 text-xs text-muted-foreground list-none">
                    {[
                      "Edit the OpenAPI spec in lib/api-spec/openapi.yaml",
                      "Run: pnpm --filter @workspace/api-spec run codegen",
                      "Update the FastAPI router to implement the new/changed endpoint",
                      "Update schemas.py with any new Pydantic models",
                      "If new DB columns/tables are needed, update models.py — they auto-create on next server start for fresh DBs; for existing DBs run ALTER TABLE manually",
                    ].map((s, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="shrink-0 w-4 h-4 rounded-full bg-primary/15 text-primary text-[9px] font-bold flex items-center justify-center mt-0.5">{i + 1}</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </SubSection>
                <SubSection title="Running type checks">
                  <CodeBlock>{`
# Full workspace typecheck (libs first, then leaf packages)
pnpm run typecheck

# Frontend only
pnpm --filter @workspace/vendora-flow run typecheck

# Libs only
pnpm run typecheck:libs
                  `}</CodeBlock>
                </SubSection>
                <SubSection title="Building for production">
                  <CodeBlock>{`
# Build the React app
pnpm --filter @workspace/vendora-flow run build
# Output: artifacts/vendora-flow/dist/public/

# Run the API in production mode (still uses run.py)
cd artifacts/api-server
SESSION_SECRET=... DATABASE_URL=... PORT=8080 python run.py
                  `}</CodeBlock>
                </SubSection>
                <SubSection title="Proxy routing (local dev)">
                  <p className="text-xs text-muted-foreground">
                    In the Replit/deployed environment a built-in reverse proxy routes traffic. Locally you need to proxy <Code>/api</Code> requests from the frontend's Vite port to the FastAPI port. The easiest approach is to add a Vite proxy config in <Code>vite.config.ts</Code>:
                  </p>
                  <CodeBlock lang="typescript">{`
// vite.config.ts — add for local development only
server: {
  proxy: {
    "/api": {
      target: "http://localhost:8080",
      changeOrigin: true,
    },
  },
},
                  `}</CodeBlock>
                </SubSection>
                <SubSection title="Adding a new page">
                  <ol className="space-y-2 text-xs text-muted-foreground list-none">
                    {[
                      "Create src/pages/my-page.tsx with a default export component wrapped in <Layout>",
                      "Import and add a route in src/App.tsx inside <RequireAuth> if protected",
                      "Add an entry to NAV_ITEMS in src/components/layout.tsx with an icon and label",
                      "If the page needs new API data, add endpoints to the OpenAPI spec and regenerate the client",
                    ].map((s, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="shrink-0 w-4 h-4 rounded-full bg-primary/15 text-primary text-[9px] font-bold flex items-center justify-center mt-0.5">{i + 1}</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </SubSection>
                <SubSection title="Useful curl snippets">
                  <CodeBlock>{`
# Get an access token
TOKEN=$(curl -s -X POST localhost:8080/api/auth/login \\
  -H "Content-Type: application/json" \\
  -d '{"email":"admin@vendoraflow.com","password":"Admin@123"}' \\
  | python3 -c "import sys,json; print(json.load(sys.stdin)['accessToken'])")

# List vendors (page 1, 20 per page) — response: {data: [...], meta: {total, page, limit, totalPages}}
curl -s "localhost:8080/api/vendors?page=1&limit=20" -H "Authorization: Bearer $TOKEN" | python3 -m json.tool

# Health check
curl localhost:8080/api/healthz

# Analytics summary
curl -s localhost:8080/api/analytics/summary -H "Authorization: Bearer $TOKEN"
                  `}</CodeBlock>
                </SubSection>
              </Section>
            )}

            {/* ── API EXPLORER ── */}
            {activeSection === "api_explorer" && (
              <Section title="API Explorer">
                <p className="text-xs text-muted-foreground mb-4">
                  Send live requests to the VendoraFlow API directly from this page. Your current session token is injected automatically. Select an endpoint on the left, optionally edit the path or body, then click <strong>Send</strong>.
                </p>
                <ApiExplorer />
              </Section>
            )}

            {/* ── CHANGELOG ── */}
            {activeSection === "changelog" && (() => {
              const sorted = [...changelog].sort((a, b) => {
                if (a.version > b.version) return -1;
                if (a.version < b.version) return 1;
                return new Date(b.date).getTime() - new Date(a.date).getTime();
              });
              const byVersion: Record<string, typeof sorted> = {};
              sorted.forEach(e => { (byVersion[e.version] ??= []).push(e); });
              const versions = Object.keys(byVersion).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
              return (
                <Section title="Changelog">
                  {changelog.length === 0 && !isAdmin && (
                    <p className="text-sm text-muted-foreground py-4 text-center">No changelog entries yet.</p>
                  )}
                  {changelog.length === 0 && isAdmin && (
                    <div className="border border-dashed border-border rounded-xl p-8 text-center space-y-2">
                      <History className="w-8 h-8 text-muted-foreground/30 mx-auto" />
                      <p className="text-sm text-muted-foreground">No changelog entries yet.</p>
                      <p className="text-xs text-muted-foreground/60">Enter Customise mode and click <strong>Add Entry</strong> to create the first release note.</p>
                    </div>
                  )}
                  {versions.map(ver => (
                    <div key={ver} className="border border-border rounded-xl overflow-hidden mb-3">
                      <div className="flex items-center justify-between px-4 py-2.5 bg-muted/20 border-b border-border">
                        <div className="flex items-center gap-2">
                          <Tag className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="font-mono text-sm font-semibold">v{ver}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {byVersion[ver][0]?.date ? new Date(byVersion[ver][0].date + "T00:00:00").toLocaleDateString(undefined, { dateStyle: "medium" }) : ""}
                        </span>
                      </div>
                      <div className="divide-y divide-border/50">
                        {byVersion[ver].map(entry => {
                          const cat = CHANGELOG_CATS.find(c => c.id === entry.category) ?? CHANGELOG_CATS[0];
                          return (
                            <div key={entry.id} className="flex items-start gap-3 px-4 py-3 group/entry hover:bg-muted/10 transition-colors">
                              <span className={cn("inline-flex items-center border rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide shrink-0 mt-0.5", cat.color)}>
                                {cat.label}
                              </span>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium">{entry.title}</p>
                                {entry.description && (
                                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{entry.description}</p>
                                )}
                              </div>
                              {editMode && isAdmin && (
                                <div className="flex gap-1 opacity-0 group-hover/entry:opacity-100 transition-opacity shrink-0">
                                  <button
                                    onClick={() => { setEditEntry(entry); setEntryForm({ version: entry.version, date: entry.date, category: entry.category, title: entry.title, description: entry.description }); setChangelogOpen(true); }}
                                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => setChangelog(c => c.filter(e => e.id !== entry.id))}
                                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </Section>
              );
            })()}

            {/* ── CUSTOM SECTIONS ── */}
            {currentCustom && (
              <Section title={currentCustom.title}>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                  {currentCustom.body || "No content yet. Click Customise → edit this section to add content."}
                </p>
              </Section>
            )}

          </div>
        </div>
      </div>

      {/* Edit built-in section modal */}
      <Dialog open={!!editTarget} onOpenChange={() => setEditTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="w-4 h-4 text-primary" /> Edit Section
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Header / Title</Label>
              <Input
                value={editTarget?.title ?? ""}
                onChange={e => setEditTarget(t => t ? { ...t, title: e.target.value } : null)}
                placeholder="Section title..."
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">
                Description <span className="text-muted-foreground font-normal">(shown at the top of the section; leave blank to hide)</span>
              </Label>
              <textarea
                value={editTarget?.description ?? ""}
                onChange={e => setEditTarget(t => t ? { ...t, description: e.target.value } : null)}
                placeholder="e.g. This section covers the database schema and migration strategy…"
                rows={3}
                className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background resize-y outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={saveEditTarget}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add custom section modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Plus className="w-4 h-4 text-primary" /> Add Custom Section</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Title *</Label>
              <Input value={newSec.title} onChange={e => setNewSec(s => ({ ...s, title: e.target.value }))} placeholder="Section title" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Content</Label>
              <textarea
                value={newSec.body}
                onChange={e => setNewSec(s => ({ ...s, body: e.target.value }))}
                rows={5}
                placeholder="Section content..."
                className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background resize-y outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleAddSection} disabled={!newSec.title.trim()}>Add Section</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Changelog entry modal */}
      <Dialog open={changelogOpen} onOpenChange={v => { setChangelogOpen(v); if (!v) setEditEntry(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="w-4 h-4 text-primary" />
              {editEntry ? "Edit Changelog Entry" : "Add Changelog Entry"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Version *</Label>
                <Input
                  value={entryForm.version}
                  onChange={e => setEntryForm(f => ({ ...f, version: e.target.value }))}
                  placeholder="e.g. 1.2.0"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Date *</Label>
                <Input
                  type="date"
                  value={entryForm.date}
                  onChange={e => setEntryForm(f => ({ ...f, date: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Category</Label>
              <div className="flex flex-wrap gap-1.5">
                {CHANGELOG_CATS.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setEntryForm(f => ({ ...f, category: cat.id }))}
                    className={cn(
                      "inline-flex items-center border rounded px-2.5 py-1 text-xs font-semibold transition-all",
                      entryForm.category === cat.id ? cat.color : "text-muted-foreground border-border hover:text-foreground"
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Title *</Label>
              <Input
                value={entryForm.title}
                onChange={e => setEntryForm(f => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Notification Digest System"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <textarea
                value={entryForm.description}
                onChange={e => setEntryForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Brief description of what changed..."
                rows={3}
                className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background resize-y outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChangelogOpen(false)}>Cancel</Button>
            <Button
              disabled={!entryForm.version.trim() || !entryForm.title.trim() || !entryForm.date}
              onClick={() => {
                if (editEntry) {
                  setChangelog(c => c.map(e => e.id === editEntry.id ? { ...entryForm, id: editEntry.id } : e));
                } else {
                  setChangelog(c => [...c, { ...entryForm, id: `cl_${Date.now()}` }]);
                }
                setChangelogOpen(false);
                setEditEntry(null);
              }}
            >
              {editEntry ? "Save Changes" : "Add Entry"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit custom section modal */}
      <Dialog open={!!editCustom} onOpenChange={() => setEditCustom(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Pencil className="w-4 h-4 text-primary" /> Edit Section</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Title *</Label>
              <Input value={editCustom?.title ?? ""} onChange={e => setEditCustom(c => c ? { ...c, title: e.target.value } : null)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Content</Label>
              <textarea
                value={editCustom?.body ?? ""}
                onChange={e => setEditCustom(c => c ? { ...c, body: e.target.value } : null)}
                rows={5}
                className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background resize-y outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditCustom(null)}>Cancel</Button>
            <Button onClick={() => {
              if (!editCustom) return;
              setCustomSections(cs => cs.map(c => c.id === editCustom.id ? { ...c, title: editCustom.title, body: editCustom.body } : c));
              setEditCustom(null);
            }}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
