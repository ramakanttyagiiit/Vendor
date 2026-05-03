import { useState } from "react";
import { Layout, PageHeader } from "@/components/layout";
import {
  BookOpen, Building2, ClipboardList, FileText, Users, BarChart3,
  Bell, Shield, Settings, AlertTriangle, Zap, GitBranch, LineChart,
  Globe, FileWarning, Key, Webhook, Send, Star, Mail,
  ChevronRight, ChevronDown, Search,
} from "lucide-react";
import { cn } from "@/lib/utils";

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
        ],
      },
      {
        heading: "Bulk Actions on Tasks",
        steps: [
          "Select multiple tasks using checkboxes on the Tasks list.",
          "Use the bulk toolbar to change status, reassign, or set priority for all selected tasks.",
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
          `Click "Export CSV" to download the filtered data.`,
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
          `Use "Run Now" to trigger a report immediately for testing.`,
        ],
      },
      {
        heading: "Power BI Embedding",
        body: `If Power BI is configured in Settings → Power BI, an embedded report tab appears in the Reports page. Enter your Power BI Workspace ID, Report ID, Embed URL, and Access Token in Settings to activate it.`,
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
        heading: "In-App Notifications",
        body: `Notifications appear in the sidebar bell icon with an unread badge. Click a notification to mark it read. Notification types include: vendor approvals/rejections, task status changes, SLA breaches, document expiry alerts, and portal submissions.`,
      },
      {
        heading: "Document Expiry Check",
        steps: [
          "Go to Notifications in the sidebar.",
          "Use the Document Expiry Check panel at the top.",
          "Select a look-ahead window (7, 14, 30, 60, or 90 days).",
          `Click "Run Expiry Check". The system scans all vendor documents and creates in-app notifications for each expiring document.`,
          "If Slack, Teams, or email is configured, alerts are also dispatched to those channels.",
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
  const [activeSection, setActiveSection] = useState("overview");
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");

  const toggleItem = (key: string) => {
    setExpandedItems(e => ({ ...e, [key]: !e[key] }));
  };

  const filtered = search.trim()
    ? SECTIONS.map(s => ({
        ...s,
        content: s.content.filter(
          c =>
            c.heading.toLowerCase().includes(search.toLowerCase()) ||
            (c.body ?? "").toLowerCase().includes(search.toLowerCase()) ||
            (c.steps ?? []).some(st => st.toLowerCase().includes(search.toLowerCase()))
        ),
      })).filter(s => s.content.length > 0 || s.title.toLowerCase().includes(search.toLowerCase()))
    : SECTIONS;

  const current = filtered.find(s => s.id === activeSection) ?? filtered[0];

  return (
    <Layout>
      <PageHeader
        title="User Manual"
        subtitle="Step-by-step guides for every feature in VendoraFlow"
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
            {filtered.map(s => (
              <button
                key={s.id}
                onClick={() => { setActiveSection(s.id); setSearch(""); }}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors rounded-none",
                  activeSection === s.id
                    ? "bg-primary/10 text-primary border-l-2 border-l-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/30 border-l-2 border-l-transparent"
                )}
              >
                <s.icon className="w-3.5 h-3.5 shrink-0" />
                <span className="font-medium">{s.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Content pane */}
        <div className="flex-1 overflow-y-auto p-6">
          {current && (
            <div className="max-w-2xl space-y-4">
              <div className="flex items-center gap-3 mb-6">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", current.bg)}>
                  <current.icon className={cn("w-5 h-5", current.color)} />
                </div>
                <div>
                  <h1 className="text-lg font-bold">{current.title}</h1>
                  <p className="text-xs text-muted-foreground">{current.content.length} topic{current.content.length !== 1 ? "s" : ""}</p>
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
                      {open
                        ? <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                        : <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                      }
                    </button>
                    {open && (
                      <div className="px-4 py-4 space-y-3">
                        {item.body && (
                          <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{item.body}</p>
                        )}
                        {item.steps && (
                          <ol className="space-y-2">
                            {item.steps.map((step, i) => (
                              <li key={i} className="flex items-start gap-3">
                                <span className={cn(
                                  "shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold mt-0.5",
                                  current.bg, current.color
                                )}>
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
    </Layout>
  );
}
