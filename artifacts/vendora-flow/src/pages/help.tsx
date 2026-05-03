import { useState, useEffect } from "react";
import { Layout, PageHeader } from "@/components/layout";
import {
  BookOpen, Building2, ClipboardList, FileText, Users, BarChart3,
  Bell, Shield, Settings, AlertTriangle, Zap, GitBranch, LineChart,
  Globe, FileWarning, Key, Webhook, Send, Star, Mail,
  ChevronRight, ChevronDown, Search, Pencil, EyeOff, Eye,
  Plus, Save, X, Loader2, CheckCircle2,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthStore } from "@/lib/auth";
import { cn } from "@/lib/utils";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

async function apiFetch(path: string, opts?: RequestInit) {
  const token = localStorage.getItem("vendora_access");
  const res = await fetch(`${BASE}/api${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(opts?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

const SECTIONS = [
  {
    id: "overview",
    icon: BookOpen,
    title: "Platform Overview",
    color: "text-primary",
    bg: "bg-primary/10",
    content: [
      {
        heading: "What is VendoraFlow?",
        body: `VendoraFlow is a production-ready Vendor Onboarding & Task Lifecycle Management platform. It centralises the entire vendor journey — from initial submission and KYC verification through document management, risk scoring, task assignment, SLA tracking, escalation, and ongoing compliance monitoring — into a single auditable workspace.`,
      },
      {
        heading: "Core Workflow",
        steps: [
          "A vendor submits details through the self-service portal or is manually added by an Ops user.",
          "The system creates an onboarding task and routes it through the configured approval chain (Ops → Legal → Finance).",
          "Reviewers add comments, request documents, and approve or reject at each step.",
          "Approved vendors are tracked for ongoing compliance: document expiry, risk score changes, and SLA breaches trigger alerts.",
          "Admins generate reports, view analytics, and configure automation rules from the Settings and Reports sections.",
        ],
      },
      {
        heading: "Default Login",
        body: `Email: admin@vendoraflow.com  |  Password: Admin@123\nAdditional seeded users: ops@vendoraflow.com, legal@vendoraflow.com, finance@vendoraflow.com, security@vendoraflow.com, it@vendoraflow.com — all with password Pass@123.`,
      },
    ],
  },
  {
    id: "vendors",
    icon: Building2,
    title: "Vendor Management",
    color: "text-indigo-400",
    bg: "bg-indigo-500/10",
    content: [
      {
        heading: "Adding a New Vendor",
        steps: [
          "Go to Vendors in the sidebar.",
          `Click "New Vendor" (top-right button).`,
          "Fill in Company Name, GST, PAN, Contact Person, Email, Phone, and Category.",
          `Click "Create Vendor". The vendor is created with status "Pending" and an onboarding task is auto-generated.`,
        ],
      },
      {
        heading: "Approving / Rejecting a Vendor",
        steps: [
          "Open a vendor from the Vendors list.",
          "Click the Approval tab to see the current step (Ops → Legal → Finance).",
          `Click "Approve" to advance to the next step, or "Reject" to halt onboarding.`,
          "Add approval notes when prompted.",
          "Once all steps are approved, the vendor status becomes Approved.",
        ],
      },
      {
        heading: "Risk Scoring",
        body: `VendoraFlow automatically computes a 0–100 risk score for each vendor based on: task rejection rate (40%), SLA breach rate (40%), and document completeness (20%). A score below 30 is Low Risk, 30–59 is Medium, 60+ is High Risk. The score updates every time vendor-related tasks are completed or documents are uploaded.`,
      },
      {
        heading: "Document Expiry Tracking",
        steps: [
          "Open a vendor's detail page and go to the Documents tab.",
          `Click "Upload Document", select a file, enter Document Type, and set an Expiry Date.`,
          "Documents with upcoming expiry appear on the Notifications page and trigger automated alerts.",
          "Run a manual expiry check anytime from Notifications → Document Expiry Check.",
        ],
      },
      {
        heading: "Vendor Portal Link",
        steps: [
          "Open a vendor detail page.",
          `Click "Generate Portal Link" to create a unique self-service URL.`,
          "Copy and share the link with the vendor. It is valid for 30 days.",
          "When the vendor submits via the portal, you receive an in-app notification, email (if SMTP is configured), Slack/Teams message, and a webhook event.",
        ],
      },
      {
        heading: "Approval History",
        steps: [
          "Open a vendor detail page and click the Approval tab.",
          "The Approval History section at the bottom of the tab shows every approval/rejection decision in chronological order.",
          "Each history entry shows the approver's name, role, decision (Approved / Rejected), timestamp, and any notes added during the decision.",
        ],
      },
      {
        heading: "Document Vault",
        steps: [
          "Open a vendor detail page and go to the Documents tab.",
          "Each document shows its type, uploader name, upload date, file size, status badge (Pending / Approved / Rejected), and expiry date.",
          "Click the status badge to cycle it: Pending → Approved → Rejected → Pending.",
          "Click the trash icon to permanently delete a document (super_admin and ops_team only).",
          "Documents nearing expiry are flagged and trigger automated notifications.",
        ],
      },
      {
        heading: "Bulk Actions",
        steps: [
          "Go to the Vendors list.",
          "Select multiple vendors using the checkboxes.",
          "Use the bulk action toolbar to Approve, Reject, or change Category for all selected vendors at once.",
        ],
      },
      {
        heading: "Saved Views / Filters",
        steps: [
          "Apply filters (status, category, date range) on the Vendors list.",
          `Click "Save View", give it a name.`,
          "Saved views appear in a dropdown at the top of the list so you can re-apply them in one click.",
        ],
      },
      {
        heading: "Pagination",
        body: `The Vendors, Tasks, and Forms lists display 20 records per page. The pagination bar at the bottom shows the current page, total records, and smart ellipsis navigation (e.g. 1 2 3 ··· 47 ··· 100) for large datasets. Use the Previous/Next arrows or click any page number to navigate. The URL does not change — pagination is in-memory for instant response.`,
      },
    ],
  },
  {
    id: "tasks",
    icon: ClipboardList,
    title: "Task Management",
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    content: [
      {
        heading: "Creating a Task",
        steps: [
          "Go to Tasks → New Task.",
          "Enter Title, Description, Priority (Low / Medium / High / Critical), and Due Date.",
          "Assign to a Department and optionally a specific user.",
          "Link to a Vendor if the task is vendor-specific.",
          `Click "Create Task".`,
        ],
      },
      {
        heading: "Task Statuses",
        body: `Tasks move through: Pending → In Progress → Under Review → Approved / Rejected / Closed.\nAny user can move a task they own. Supervisors can override any status. Rejected tasks require a reason comment.`,
      },
      {
        heading: "SLA Tracking",
        body: `Every task inherits SLA deadlines from the active SLA configuration (Settings → SLA). If a task is not completed by its SLA deadline, it is marked "SLA Breached" and the analytics dashboards update automatically. Breached tasks also appear in the Escalation section.`,
      },
      {
        heading: "Subtasks & Workflow Templates",
        steps: [
          "Open a task detail page.",
          `Click "Add Subtask" or apply a Workflow Template from the Templates section.`,
          "Subtasks inherit the parent's vendor link and SLA config.",
          "The parent task cannot be completed until all required subtasks are done.",
        ],
      },
      {
        heading: "Comments & Attachments",
        steps: [
          "Open any task.",
          "Scroll to the Comments section at the bottom.",
          "Type a comment and optionally attach a file.",
          "All comments are visible to everyone with access to the task and are included in the Audit Log.",
          "Timestamps appear as relative time (e.g. '2 hours ago') and show the exact date on hover.",
        ],
      },
      {
        heading: "Deleting Comments",
        steps: [
          "Open a task detail page and scroll to the Comments section.",
          "Hover over a comment you authored (or any comment if you are super_admin).",
          "Click the trash icon that appears on the right of the comment.",
          "The comment is permanently removed and the action is recorded in the Audit Log.",
        ],
      },
      {
        heading: "Bulk Actions on Tasks",
        steps: [
          "Go to Tasks and select one or more tasks using the checkboxes on the left of each row.",
          "A floating action bar animates up from the bottom of the screen showing the number of selected tasks.",
          "Approve — advances each selected task one step through the approval flow (Pending Ops → Ops Review → Legal Review → Approved). Tasks already at a final state are skipped.",
          "Priority — click to expand an inline selector with four colour-coded pills (Critical / High / Medium / Low). Click a pill to apply the priority to all selected tasks instantly.",
          "Reassign — click to reveal a user dropdown. Select a user and click \"Assign\" to reassign all selected tasks to that person.",
          "Close — closes all selected tasks that are in an Approved or Rejected state.",
          "Delete — click once to reveal a confirmation step showing the count. Click \"Confirm\" to permanently delete the selected tasks.",
          "Each action shows a spinner while in-flight. Click the × on the right of the bar to clear the selection without taking any action.",
        ],
      },
    ],
  },
  {
    id: "forms",
    icon: FileText,
    title: "Dynamic Forms",
    color: "text-violet-400",
    bg: "bg-violet-500/10",
    content: [
      {
        heading: "Creating a Form",
        steps: [
          "Go to Forms → New Form.",
          "Enter a form name and description, and select a Template Type (KYC, compliance, etc.).",
          "Use the drag-and-drop field builder to add fields: Text, Number, Dropdown, Date, Checkbox, File Upload, Textarea.",
          "Mark fields as Required as needed.",
          `Click "Save". Toggle "Published" to make the form available on vendor portals.`,
        ],
      },
      {
        heading: "Editing a Form",
        steps: [
          "Open the form from the Forms list.",
          "Edit field labels, options, or required flags.",
          "Reorder fields by dragging.",
          `Click "Save Changes". Each save creates a new version — the form version is stored with every submission.`,
        ],
      },
      {
        heading: "Viewing Submissions",
        body: `Form submissions are linked to the vendor portal token and stored per vendor. Open a vendor detail page and go to the Portal tab to see all submitted form data for that vendor.`,
      },
    ],
  },
  {
    id: "users",
    icon: Users,
    title: "User Management",
    color: "text-cyan-400",
    bg: "bg-cyan-500/10",
    content: [
      {
        heading: "Inviting a User",
        steps: [
          "Go to Users → Invite User.",
          "Enter Name, Email, Role, and optionally Department.",
          "A temporary password is auto-generated. If SMTP is configured, an invitation email is sent automatically.",
          "The user must change their password on first login.",
        ],
      },
      {
        heading: "Roles",
        body: `Built-in roles: super_admin (full access), ops_team (vendor & task management), legal (legal review), finance (finance review), security (security review), it (IT tasks).\nCustom roles can be created in Settings → Roles with granular permission toggles per section.`,
      },
      {
        heading: "Editing a User",
        steps: [
          "Open the user from the Users list.",
          "Edit Name, Role, Department, or Status.",
          `Deactivating a user (Status → Inactive) prevents login without deleting their history.`,
        ],
      },
    ],
  },
  {
    id: "analytics",
    icon: LineChart,
    title: "Analytics",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    content: [
      {
        heading: "What Analytics Shows",
        body: `The Analytics page shows live counts across vendors, tasks, documents, and users, plus 5 charts:\n• Vendors by Category — how your vendor base is distributed\n• Tasks by Status — current pipeline snapshot\n• Vendor Onboarding Funnel — drop-off at each approval stage\n• Vendor Risk Distribution — risk tier pie chart\n• Department Performance — task completion & SLA compliance per team\n• Task Velocity — weekly created/completed/rejected trend\n• SLA Compliance Trend — weekly on-time rate`,
      },
      {
        heading: "Interpreting KPI Cards",
        body: `The 8 KPI cards at the top always show live database counts regardless of date filters. Charts populate once tasks and vendors have been created and processed over time — empty charts simply mean no activity yet in that window.`,
      },
    ],
  },
  {
    id: "reports",
    icon: BarChart3,
    title: "Reports & Exports",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    content: [
      {
        heading: "Exporting Data",
        steps: [
          "Go to Reports in the sidebar.",
          "Select the Vendors, Tasks, or Audit Logs tab.",
          "Apply optional filters (status, category, date range).",
          `If Reports UI → Show export buttons is enabled in Settings, click "CSV" or "Excel" to download the filtered data.`,
          "Exports include the same filtered rows shown on screen and preserve the current date/status filters.",
        ],
      },
      {
        heading: "Scheduling Automated Reports",
        steps: [
          "Go to Reports → Schedules tab.",
          `Click "New Schedule".`,
          "Set name, frequency (Daily / Weekly / Quarterly), day of week or month, and select report types (Vendors, Tasks, Audit Logs).",
          "Add one or more recipient email addresses.",
          `Click "Create Schedule". Reports will be generated and emailed automatically at the configured time.`,
          `Use the play icon on a schedule card to trigger a report immediately when you need an on-demand run.`,
        ],
      },
      {
        heading: "Power BI Embedding",
        body: `If Power BI is configured in Settings → Power BI, an embedded report tab appears in the Reports page. Enter your Power BI Workspace ID, Report ID, Embed URL, and Access Token in Settings to activate it.`,
      },
      {
        heading: "Publishing Reports UI",
        body: `Admins can control Reports visibility from Settings → Reports UI. Use the toggles to publish or hide analytics charts, the vendor/task chart sections, and export buttons without changing code. When a section is hidden, it disappears from the Reports page for all users.`,
      },
    ],
  },
  {
    id: "notifications",
    icon: Bell,
    title: "Notifications",
    color: "text-rose-400",
    bg: "bg-rose-500/10",
    content: [
      {
        heading: "Notification Bell Dropdown",
        body: `A persistent bell button sits in the top-right corner of every page. When you have unread notifications, a blue badge count animates onto the button (shows up to 99+).\n\nClick the bell to open a dropdown panel showing your 12 most recent notifications. Each entry shows:\n• A colour-coded icon for the notification type (SLA warning, document expiry, approval, comment, etc.)\n• The notification title and a two-line message preview\n• A relative timestamp ("2m ago", "3h ago", "1d ago")\n• A blue dot indicator on unread items\n\nClick any row to mark it as read. Use "All read" in the panel header to mark every notification read at once. Click "View all notifications →" at the bottom to open the full Notifications page.\n\nPress Escape or click anywhere outside the panel to close it.`,
      },
      {
        heading: "Notification Types & Icons",
        body: `Each notification type is represented by a distinct icon and colour:\n• SLA Warning — amber clock (task approaching SLA deadline)\n• SLA Breach — red alert triangle (task has exceeded SLA)\n• Task Comment — blue speech bubble (someone commented on your task)\n• Task Assigned — violet user-check (a task was assigned to you)\n• Document Expiry — amber file warning (a vendor document is expiring soon)\n• Approved — emerald check circle (vendor or task approved)\n• Rejected — red X circle (vendor or task rejected)\n• Closed — grey lock (task or vendor closed)\n• All others — blue bell`,
      },
      {
        heading: "Sidebar Badge",
        body: `The Notifications entry in the left sidebar also shows the unread count as a blue badge — a small number pill when the sidebar is expanded, or a small dot in the top-right of the Bell icon when the sidebar is collapsed. Both the sidebar badge and the bell button share the same live count, updated every 30 seconds.`,
      },
      {
        heading: "Real-Time Notification Toasts",
        body: `VendoraFlow polls for new notifications every 30 seconds in the background. When a new unread notification arrives — such as a vendor being approved or rejected, or a comment on your task — a toast pop-up appears in the bottom-right corner automatically. If multiple notifications arrive at once, a grouped toast shows the count and the first two titles. Toasts dismiss automatically after 5–6 seconds.`,
      },
      {
        heading: "Notification Triggers",
        body: `The following actions generate in-app notifications:\n• Vendor approved or rejected — all users with ops_team, legal, finance, or super_admin roles are notified.\n• Task comment added — the task's assignee is notified.\n• Document expiry — all users receive a notification per expiring document (from the daily scheduler or manual check).\n• Portal submission — the portal link creator receives a notification.\n• SLA breach — the task assignee and escalation targets are notified.`,
      },
      {
        heading: "Full Notifications Page",
        steps: [
          "Go to Notifications in the sidebar (or click \"View all notifications →\" in the bell dropdown).",
          "The page lists all notifications in reverse-chronological order.",
          "Click any unread row to mark it read. Click \"Mark All Read\" (top-right) to clear the badge entirely.",
          "Use the Document Expiry Check panel at the top to manually scan all vendor documents for upcoming expirations.",
          "Select a look-ahead window (7, 14, 30, 60, or 90 days) and click \"Run Expiry Check\".",
          "If Slack, Teams, or email is configured, expiry alerts are also dispatched to those channels.",
          "This check also runs automatically every 24 hours via the background scheduler.",
        ],
      },
    ],
  },
  {
    id: "escalation",
    icon: AlertTriangle,
    title: "Escalation Rules",
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    content: [
      {
        heading: "How Escalation Works",
        body: `Escalation rules define what happens when a task breaches its SLA deadline. The system checks every 30 minutes and can reassign, notify, or change the priority of overdue tasks automatically.`,
      },
      {
        heading: "Creating an Escalation Rule",
        steps: [
          "Go to Escalation in the sidebar.",
          `Click "New Rule".`,
          "Set the trigger condition: hours overdue before escalating.",
          "Choose actions: reassign to a user, notify a role, change priority to Critical.",
          "Optionally limit the rule to a specific department or task type.",
          `Enable the rule and click "Save".`,
        ],
      },
    ],
  },
  {
    id: "auto-assign",
    icon: Zap,
    title: "Auto-Assignment Rules",
    color: "text-yellow-400",
    bg: "bg-yellow-500/10",
    content: [
      {
        heading: "What Auto-Assignment Does",
        body: `Auto-assignment rules automatically assign newly created tasks to specific users or departments based on criteria like vendor category, task priority, or task type — eliminating manual routing.`,
      },
      {
        heading: "Creating an Auto-Assignment Rule",
        steps: [
          "Go to Auto-Assign in the sidebar.",
          `Click "New Rule".`,
          "Define matching conditions: vendor category, priority, or title keywords.",
          "Set the assignment target: a specific user or a department (round-robin within the department).",
          `Click "Save Rule" and enable it.`,
        ],
      },
    ],
  },
  {
    id: "workflows",
    icon: GitBranch,
    title: "Workflow Templates",
    color: "text-teal-400",
    bg: "bg-teal-500/10",
    content: [
      {
        heading: "What Workflow Templates Do",
        body: `Workflow templates define a reusable sequence of subtasks that can be applied to any task in one click. For example, a "Standard KYC" template might create subtasks for Document Verification, GST Check, Legal Review, and Final Approval — all with pre-set assigned roles and relative due dates.`,
      },
      {
        heading: "Creating a Template",
        steps: [
          "Go to Workflows in the sidebar.",
          `Click "New Template".`,
          "Add a name and description.",
          "Add steps: each step has a title, assigned role, and due offset (days after the parent task's start date).",
          "Set step dependencies (e.g. Step 3 requires Step 2 to complete first).",
          `Click "Save Template".`,
        ],
      },
      {
        heading: "Applying a Template to a Task",
        steps: [
          "Open any task detail page.",
          `Click "Apply Template" in the Subtasks section.`,
          "Select a template from the dropdown.",
          "All template steps are created as subtasks, assigned to the correct roles with calculated due dates.",
        ],
      },
    ],
  },
  {
    id: "audit",
    icon: Shield,
    title: "Audit Logs",
    color: "text-slate-400",
    bg: "bg-slate-500/10",
    content: [
      {
        heading: "What is Logged",
        body: `Every significant action in VendoraFlow is written to the immutable Audit Log: vendor creation/approval/rejection, task status changes, user invitations, document uploads, settings changes, role permission edits, and webhook configurations.`,
      },
      {
        heading: "Viewing & Filtering Logs",
        steps: [
          "Go to Audit Logs in the sidebar.",
          "Filter by entity type (vendor, task, user, settings), action, or date range.",
          "Click on any log entry to expand details.",
          "Export filtered logs as CSV from the Reports section.",
        ],
      },
    ],
  },
  {
    id: "settings",
    icon: Settings,
    title: "Settings",
    color: "text-gray-400",
    bg: "bg-gray-500/10",
    content: [
      {
        heading: "Branding",
        body: `Customise App Name, Logo URL, Primary Color, Accent Color, and Theme (Light/Dark). Changes apply immediately — Primary Color updates the sidebar, buttons, and active states; Accent Color updates secondary interactive elements. Click "Save Branding" to persist.`,
      },
      {
        heading: "System Settings",
        body: `Set Support Email, Maximum File Upload size (MB), and Session Timeout (minutes).`,
      },
      {
        heading: "Login & SSO",
        body: `Choose between Password-only login or SSO (SAML 2.0 / OIDC via Google, Microsoft, Okta). Enter your SSO Client ID, Client Secret, and Metadata URL. Set the Redirect URL to your VendoraFlow domain + /api/auth/sso/callback.`,
      },
      {
        heading: "Email / SMTP",
        steps: [
          `Go to Settings → Email.`,
          "Enable email sending and enter your SMTP host, port, username, and password.",
          "Set a From Email and From Name.",
          "Toggle TLS on (recommended for port 587).",
          `Click "Send Test Email" to verify — a test email is sent to your admin account.`,
          `Click "Save Email Settings".`,
        ],
      },
      {
        heading: "Messaging (Slack & Teams)",
        steps: [
          `Go to Settings → Messaging.`,
          "In Slack: create an Incoming Webhook app in your Slack workspace and paste the webhook URL.",
          "In Microsoft Teams: add an Incoming Webhook connector to your channel and paste the URL.",
          `Click "Send Test Message" for each channel to verify delivery.`,
          `Click "Save Messaging Settings".`,
          "Once saved, portal submissions and document expiry alerts will post formatted messages to both channels.",
        ],
      },
      {
        heading: "Webhooks",
        steps: [
          `Go to Settings → Webhooks.`,
          `Click "Add Webhook".`,
          "Enter the endpoint URL, an optional HMAC-SHA256 secret for request signing, and check which events to subscribe to.",
          "Events available: Portal Submission, Document Expiry, Vendor Approved/Rejected, Task Approved/Rejected.",
          `Click "Create Webhook".`,
          `Test delivery anytime using the Send (paper plane) icon on the webhook card.`,
          "VendoraFlow POSTs a JSON payload with event name, timestamp, and data to your endpoint.",
        ],
      },
      {
        heading: "Roles & Permissions",
        steps: [
          `Go to Settings → Roles.`,
          `Click "New Role" to create a custom role with a unique slug.`,
          "Select the role from the list and toggle permissions per section (Vendors, Tasks, Reports, Settings, etc.).",
          `Click "Save Permissions".`,
          "Assign the role to users in the Users section.",
        ],
      },
      {
        heading: "SLA Configuration",
        steps: [
          `Go to Settings → SLA.`,
          `Click "New SLA Config".`,
          "Enter days allowed for Vendor Response, Ops Review, Legal Review, and Subtasks.",
          "Check 'Set as default' to make this the active config for all new tasks.",
          `Click "Create".`,
        ],
      },
    ],
  },
  {
    id: "portal",
    icon: Globe,
    title: "Vendor Self-Service Portal",
    color: "text-blue-300",
    bg: "bg-blue-400/10",
    content: [
      {
        heading: "How the Portal Works",
        body: `The vendor self-service portal lets external vendors fill in their details and upload documents without needing a VendoraFlow account. Each portal link is unique, time-limited (30 days), and linked to a specific vendor record.`,
      },
      {
        heading: "Generating & Sharing a Portal Link",
        steps: [
          "Open a Vendor detail page.",
          `Click "Generate Portal Link".`,
          "Copy the link and share it with the vendor via email or messaging.",
          "The vendor opens the link, fills in the form, and clicks Submit.",
          "On submission, an in-app notification is created, an email is sent to the link creator (if SMTP is set up), and any configured webhooks / Slack / Teams integrations fire.",
        ],
      },
    ],
  },
  {
    id: "notifications-config",
    icon: Mail,
    title: "Email & Alert Configuration",
    color: "text-pink-400",
    bg: "bg-pink-500/10",
    content: [
      {
        heading: "Enabling Email Alerts",
        body: `All email alerts (invite emails, report emails, portal submission notifications, document expiry alerts) require SMTP to be configured and enabled in Settings → Email. Without SMTP, the system silently skips email sending but still creates in-app notifications.`,
      },
      {
        heading: "Alert Triggers",
        body: `Alerts fire on: vendor portal submission, document expiry (within configured look-ahead window), scheduled report delivery, user invitation, task SLA breach (escalation), and approval/rejection events.\n\nEach alert type is routed through: In-app notification → Email (if SMTP) → Slack (if configured) → Teams (if configured) → Webhooks (if subscribed).`,
      },
    ],
  },
];

export default function HelpPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === "super_admin";

  const [activeSection, setActiveSection] = useState("overview");
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");

  // CMS state
  const [editMode, setEditMode] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [customSections, setCustomSections] = useState<{ id: string; title: string; body: string; hidden?: boolean }[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveOk, setSaveOk] = useState(false);

  // Edit section title + description
  const [editTarget, setEditTarget] = useState<{ id: string; title: string; description: string } | null>(null);
  const [titleOverrides, setTitleOverrides] = useState<Record<string, string>>({});
  const [descriptionOverrides, setDescriptionOverrides] = useState<Record<string, string>>({});

  // Add custom section
  const [addOpen, setAddOpen] = useState(false);
  const [newSection, setNewSection] = useState({ title: "", body: "" });

  // Edit custom section
  const [editCustom, setEditCustom] = useState<{ id: string; title: string; body: string } | null>(null);

  // Load CMS from backend
  useEffect(() => {
    apiFetch("/settings/cms/help").then(d => {
      if (d?.hiddenIds) setHiddenIds(new Set(d.hiddenIds));
      if (d?.titleOverrides) setTitleOverrides(d.titleOverrides ?? {});
      if (d?.descriptionOverrides) setDescriptionOverrides(d.descriptionOverrides ?? {});
      if (d?.customSections) setCustomSections(d.customSections ?? []);
    }).catch(() => {});
  }, []);

  const saveCms = async () => {
    setSaving(true);
    try {
      await apiFetch("/settings/cms/help", {
        method: "PUT",
        body: JSON.stringify({ hiddenIds: [...hiddenIds], titleOverrides, descriptionOverrides, customSections }),
      });
      setSaveOk(true);
      setTimeout(() => setSaveOk(false), 2000);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const toggleHidden = (id: string) => {
    setHiddenIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleAddSection = () => {
    if (!newSection.title.trim()) return;
    const id = `custom_${Date.now()}`;
    setCustomSections(s => [...s, { id, title: newSection.title, body: newSection.body }]);
    setNewSection({ title: "", body: "" });
    setAddOpen(false);
  };

  const deleteCustomSection = (id: string) => {
    setCustomSections(s => s.filter(c => c.id !== id));
  };

  const saveCustomEdit = () => {
    if (!editCustom) return;
    setCustomSections(s => s.map(c => c.id === editCustom.id ? { ...c, title: editCustom.title, body: editCustom.body } : c));
    setEditCustom(null);
  };

  const saveTitleEdit = () => {
    if (!editTarget) return;
    setTitleOverrides(t => ({ ...t, [editTarget.id]: editTarget.title }));
    if (editTarget.description.trim()) {
      setDescriptionOverrides(d => ({ ...d, [editTarget.id]: editTarget.description }));
    } else {
      setDescriptionOverrides(d => { const n = { ...d }; delete n[editTarget.id]; return n; });
    }
    setEditTarget(null);
  };

  const toggleItem = (key: string) => {
    setExpandedItems(e => ({ ...e, [key]: !e[key] }));
  };

  // Build visible section list for sidebar / content
  const visibleBuiltin = editMode ? SECTIONS : SECTIONS.filter(s => !hiddenIds.has(s.id));
  const visibleCustom = editMode
    ? customSections
    : customSections.filter(c => !c.hidden);

  const filtered = search.trim()
    ? visibleBuiltin.map(s => ({
        ...s,
        title: titleOverrides[s.id] ?? s.title,
        content: s.content.filter(
          c => c.heading.toLowerCase().includes(search.toLowerCase()) ||
               (c.body ?? "").toLowerCase().includes(search.toLowerCase()) ||
               (c.steps ?? []).some(st => st.toLowerCase().includes(search.toLowerCase()))
        ),
      })).filter(s => s.content.length > 0 || s.title.toLowerCase().includes(search.toLowerCase()))
    : visibleBuiltin.map(s => ({ ...s, title: titleOverrides[s.id] ?? s.title }));

  const isCustomActive = customSections.some(c => c.id === activeSection);
  const current = filtered.find(s => s.id === activeSection) ?? filtered[0];
  const currentCustom = isCustomActive ? customSections.find(c => c.id === activeSection) : null;

  return (
    <Layout>
      <PageHeader
        title="User Manual"
        subtitle="Step-by-step guides for every feature in VendoraFlow"
        action={
          isAdmin ? (
            <div className="flex items-center gap-2">
              {editMode && (
                <>
                  <Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs" onClick={() => setAddOpen(true)}>
                    <Plus className="w-3 h-3" /> Add Section
                  </Button>
                  <Button size="sm" className="gap-1.5 h-8 text-xs" onClick={saveCms} disabled={saving}>
                    {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : saveOk ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <Save className="w-3 h-3" />}
                    {saveOk ? "Saved!" : "Save Changes"}
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant={editMode ? "default" : "outline"}
                className="gap-1.5 h-8 text-xs"
                onClick={() => setEditMode(v => !v)}
              >
                <Pencil className="w-3 h-3" />
                {editMode ? "Exit Edit" : "Edit Manual"}
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="flex h-[calc(100vh-120px)] overflow-hidden">
        {/* Sidebar TOC */}
        <div className="w-56 shrink-0 border-r border-border flex flex-col">
          <div className="p-3 border-b border-border">
            <div className="flex items-center gap-2 bg-muted/30 border border-border rounded-lg px-2.5 py-1.5">
              <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search docs..."
                className="text-xs bg-transparent outline-none flex-1 text-foreground placeholder:text-muted-foreground"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto py-2">
            {/* Built-in sections */}
            {filtered.map(s => {
              const isHidden = hiddenIds.has(s.id);
              return (
                <div key={s.id} className="flex items-center group/nav">
                  <button
                    onClick={() => { setActiveSection(s.id); setSearch(""); }}
                    className={cn(
                      "flex-1 flex items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors",
                      activeSection === s.id
                        ? "bg-primary/10 text-primary border-l-2 border-l-primary"
                        : isHidden
                          ? "text-muted-foreground/40 hover:text-muted-foreground hover:bg-muted/20 border-l-2 border-l-transparent line-through"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/30 border-l-2 border-l-transparent"
                    )}
                  >
                    <s.icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-medium truncate">{s.title}</span>
                  </button>
                  {editMode && (
                    <div className="flex shrink-0 pr-1 gap-0.5 opacity-0 group-hover/nav:opacity-100 transition-opacity">
                      <button onClick={() => toggleHidden(s.id)} className="p-1 rounded hover:bg-muted text-muted-foreground" title={isHidden ? "Show" : "Hide"}>
                        {isHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      </button>
                      <button onClick={() => setEditTarget({ id: s.id, title: titleOverrides[s.id] ?? s.title, description: descriptionOverrides[s.id] ?? "" })} className="p-1 rounded hover:bg-muted text-muted-foreground" title="Edit title & description">
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {/* Custom sections */}
            {visibleCustom.map(c => (
              <div key={c.id} className="flex items-center group/nav">
                <button
                  onClick={() => { setActiveSection(c.id); setSearch(""); }}
                  className={cn(
                    "flex-1 flex items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors",
                    activeSection === c.id
                      ? "bg-primary/10 text-primary border-l-2 border-l-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/30 border-l-2 border-l-transparent"
                  )}
                >
                  <Star className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  <span className="font-medium truncate">{c.title}</span>
                </button>
                {editMode && (
                  <div className="flex shrink-0 pr-1 gap-0.5 opacity-0 group-hover/nav:opacity-100 transition-opacity">
                    <button onClick={() => setEditCustom({ id: c.id, title: c.title, body: c.body })} className="p-1 rounded hover:bg-muted text-muted-foreground"><Pencil className="w-3 h-3" /></button>
                    <button onClick={() => deleteCustomSection(c.id)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive"><X className="w-3 h-3" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content pane */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Custom section content */}
          {currentCustom && (
            <div className="max-w-2xl space-y-4">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center">
                  <Star className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h1 className="text-lg font-bold">{currentCustom.title}</h1>
                  <p className="text-xs text-muted-foreground">Custom section</p>
                </div>
              </div>
              <div className="border border-border rounded-xl p-5">
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{currentCustom.body || "No content yet."}</p>
              </div>
            </div>
          )}

          {/* Built-in section content */}
          {!currentCustom && current && (
            <div className="max-w-2xl space-y-4">
              <div className="flex items-center gap-3 mb-6">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", current.bg)}>
                  <current.icon className={cn("w-5 h-5", current.color)} />
                </div>
                <div>
                  <h1 className="text-lg font-bold">{current.title}</h1>
                  <p className="text-xs text-muted-foreground">
                    {descriptionOverrides[current.id] || `${current.content.length} topic${current.content.length !== 1 ? "s" : ""}`}
                  </p>
                </div>
              </div>

              {current.content.map((item, idx) => {
                const key = `${current.id}-${idx}`;
                const open = expandedItems[key] !== false;
                return (
                  <div key={key} className="border border-border rounded-xl overflow-hidden">
                    <button
                      onClick={() => toggleItem(key)}
                      className="w-full flex items-center justify-between px-4 py-3 bg-muted/20 hover:bg-muted/30 transition-colors text-left"
                    >
                      <span className="text-sm font-semibold">{item.heading}</span>
                      {open ? <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />}
                    </button>
                    {open && (
                      <div className="px-4 py-4 space-y-3">
                        {item.body && <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{item.body}</p>}
                        {item.steps && (
                          <ol className="space-y-2">
                            {item.steps.map((step, i) => (
                              <li key={i} className="flex items-start gap-3">
                                <span className={cn("shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold mt-0.5", current.bg, current.color)}>
                                  {i + 1}
                                </span>
                                <span className="text-sm text-foreground/85 leading-relaxed">{step}</span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Edit Section Title + Description Modal */}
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
                Description <span className="text-muted-foreground font-normal">(shown below the title; leave blank to use default)</span>
              </Label>
              <textarea
                value={editTarget?.description ?? ""}
                onChange={e => setEditTarget(t => t ? { ...t, description: e.target.value } : null)}
                placeholder="e.g. An introduction to vendor onboarding workflows…"
                rows={3}
                className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background resize-y outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={saveTitleEdit}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Custom Section Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Plus className="w-4 h-4 text-primary" /> Add Custom Section</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Title *</Label>
              <Input value={newSection.title} onChange={e => setNewSection(s => ({ ...s, title: e.target.value }))} placeholder="Section title" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Content</Label>
              <textarea
                value={newSection.body}
                onChange={e => setNewSection(s => ({ ...s, body: e.target.value }))}
                placeholder="Write the section content here..."
                rows={6}
                className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background resize-y outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleAddSection} disabled={!newSection.title.trim()}>Add Section</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Custom Section Modal */}
      <Dialog open={!!editCustom} onOpenChange={() => setEditCustom(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Pencil className="w-4 h-4 text-primary" /> Edit Section</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Title *</Label>
              <Input value={editCustom?.title ?? ""} onChange={e => setEditCustom(c => c ? { ...c, title: e.target.value } : null)} placeholder="Section title" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Content</Label>
              <textarea
                value={editCustom?.body ?? ""}
                onChange={e => setEditCustom(c => c ? { ...c, body: e.target.value } : null)}
                rows={6}
                className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background resize-y outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditCustom(null)}>Cancel</Button>
            <Button onClick={saveCustomEdit}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
