# VendoraFlow — User Manual

**Version:** 2.0 | **Last updated:** May 2026

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Logging In](#2-logging-in)
3. [Dashboard Overview](#3-dashboard-overview)
4. [Vendor Management](#4-vendor-management)
5. [Task Lifecycle — Vendor Onboarding Flow](#5-task-lifecycle--vendor-onboarding-flow)
6. [Vendor Portal](#6-vendor-portal)
7. [Form Templates](#7-form-templates)
8. [Subtask Management](#8-subtask-management)
9. [Audit Trail](#9-audit-trail)
10. [Notifications & SLA Alerts](#10-notifications--sla-alerts)
11. [Reports & Export](#11-reports--export)
12. [Settings & Administration](#12-settings--administration)
13. [Roles & Permissions](#13-roles--permissions)

---

## 1. Introduction

VendoraFlow is a vendor onboarding and task lifecycle management platform. It provides a structured, audited workflow for onboarding new vendors — from initial questionnaire dispatch through multi-stage ops and legal review to final approval.

Key capabilities:
- **Structured onboarding flow** across five stages with full audit trail
- **Vendor portal** — a secure link sent directly to vendors for questionnaire submission
- **Multi-stage approval** — Ops review, Legal review, and four department sub-checks
- **SLA tracking** — automated warnings at 80% and breach alerts at 100% of SLA time
- **Role-based access** — each team sees only what they need

---

## 2. Logging In

Navigate to the app URL and use the sign-in form.

| Account | Email | Password |
|---|---|---|
| Super Admin | admin@vendoraflow.com | Admin@123 |
| Ops Manager | ops@vendoraflow.com | Pass@123 |
| Legal Manager | legal@vendoraflow.com | Pass@123 |
| Finance Manager | finance@vendoraflow.com | Pass@123 |
| Security Lead | security@vendoraflow.com | Pass@123 |
| IT Lead | it@vendoraflow.com | Pass@123 |

After login, JWT tokens are stored securely in the browser. Sessions expire after 60 minutes; refresh tokens keep you logged in for 30 days.

---

## 3. Dashboard Overview

The dashboard provides at-a-glance metrics:

- **Total Vendors / Active Vendors** — vendor count by status
- **Open Tasks / SLA Breached** — live task health indicators
- **Onboarding Funnel** — bar chart showing task counts at each pipeline stage
- **Task Trend** — weekly task volume over time
- **Recent Activity** — latest audit events across the platform

---

## 4. Vendor Management

### Finding a Vendor

Go to **Vendors** in the sidebar. Use the search bar to find by company name or use the category/status dropdowns to filter.

### Creating a Vendor

Click **New Vendor** and fill in:

- **Company details** — name, category, registration number, website
- **Contact information** — primary contact name, email, phone
- **Banking details** — for finance department review
- **Assigned coordinator** — the internal user responsible for this vendor

### Vendor Detail Page

Click any vendor to see:
- **Approval progress bar** — visual indicator of onboarding stage
- **Linked tasks** — all onboarding tasks for this vendor
- **Documents** — uploaded compliance documents
- **Performance metrics** — on-time delivery, quality scores

---

## 5. Task Lifecycle — Vendor Onboarding Flow

This is the core workflow. Every vendor onboarding task moves through five stages:

```
Pending Vendor → Pending Ops → Ops Review → Legal Review → Approved → Closed
```

### Stage Descriptions

| Stage | Who Acts | What Happens |
|---|---|---|
| **Pending Vendor** | Vendor | Vendor fills in the onboarding questionnaire via the portal link |
| **Pending Ops** | Ops Team | Vendor has submitted; ops team reviews the submission |
| **Ops Review** | Ops Manager | Detailed ops review; can approve (moves to Legal) or reject permanently |
| **Legal Review** | Legal Manager | Legal compliance check; approve creates four department subtasks |
| **Approved** | Dept Heads | Department subtasks (Legal, Security, IT, Finance) are worked and closed |
| **Closed** | System / Admin | All four subtasks closed → parent task automatically closes |

### Creating a Task

1. Go to **Tasks** → **New Task**
2. Fill in title, description, priority, due date
3. Select the **vendor(s)** to onboard
4. Choose a **form template** (the questionnaire the vendor will fill)
5. Optionally assign an **SLA config** and **assignee**
6. Click **Create Task** — task starts in **Pending Vendor** status

### Reviewing a Submission (Ops Team)

When a vendor submits the questionnaire, the task moves to **Pending Ops**. Open the task and:

- Review the **Questionnaire** tab to see all answers field by field
- Click **Approve (Send to Ops Review)** to advance the task
- Click **Send Back to Vendor** to return it with feedback — the vendor gets a new portal link and can resubmit

### Approving Through the Pipeline

Each approval button is context-aware:

| Current Stage | Approve Button Label | Result |
|---|---|---|
| Pending Ops | Approve (Send to Ops Review) | Task → Ops Review |
| Ops Review | Approve (Send to Legal) | Task → Legal Review |
| Legal Review | Approve & Close (Finalize) | Task → Approved + 4 subtasks created |

### Rejection Behaviour

| Rejected At | Result |
|---|---|
| Pending Ops | Task sent back to **Pending Vendor**; vendor notified to resubmit |
| Ops Review | Task permanently **Rejected** |
| Legal Review | Task permanently **Rejected** |

### Send Portal Link

From a task in **Pending Vendor** status, click **Send Portal Link** to generate a fresh vendor portal URL. The link can include a custom message and expiry period.

---

## 6. Vendor Portal

The vendor portal is a public page (no login required) accessible via a secure token link.

### What the Vendor Sees

- Task title and any rejection feedback from a previous submission
- The questionnaire form with all configured fields
- A **Submit** button that sends the responses directly into the platform

### After Submission

The task immediately moves to **Pending Ops** and the ops team is notified. The portal link becomes inactive; a new one must be generated if a resubmission is needed.

---

## 7. Form Templates

Form templates define the questionnaire sent to vendors.

### Creating a Template

1. Go to **Forms** → create or select a template
2. Use the **Form Builder** to add fields: text, number, date, select, textarea
3. Set field labels, required status, and ordering
4. Use the **Extract from Doc** panel to auto-generate fields from a PDF or document
5. Click **Publish** when the form is ready to use

---

## 8. Subtask Management

When a task reaches **Approved** status, four department subtasks are automatically created:

| Subtask | Department | Purpose |
|---|---|---|
| — Legal Review | Legal | Legal compliance sign-off |
| — Security Review | Security | Information security assessment |
| — IT Review | IT | Systems integration check |
| — Finance Review | Finance | Financial due diligence |

### Closing Subtasks

Open the parent task → **Subtasks** tab → click **Mark Closed** next to each subtask as the department finishes its review.

When the **last subtask** is marked closed, the parent task is **automatically closed** — no manual step needed.

---

## 9. Audit Trail

Every action on every task is recorded in a timestamped, tamper-evident log.

### Task-Level Audit Log

Open any task → **Audit Log** tab. The timeline shows:

| Icon Colour | Meaning |
|---|---|
| Indigo | Task created |
| Cyan | Vendor submitted questionnaire |
| Green | Task approved / advanced |
| Amber | Sent back to vendor |
| Red | Task rejected / SLA breached |
| Purple | Field updated |
| Violet | Subtask created |
| Slate | Task closed |

Each entry shows the **actor** (name + role), an **event label**, a human-readable **description**, and the **relative time** (hover for exact timestamp).

### Platform-Wide Audit Log

Go to **Audit** in the sidebar for a searchable, filterable log across all entities — tasks, vendors, users, forms, settings. Available to super_admin, ops_team, and legal roles.

---

## 10. Notifications & SLA Alerts

### In-App Notifications

The bell icon in the sidebar shows unread notification count. Click to open the full notification feed. Each notification can be marked read individually or all at once.

### SLA Warnings

SLA timers track elapsed time since the task entered its current phase.

- **Yellow warning** — shown on the task card and detail page when ≤ 48 hours remaining
- **Red urgent** — shown when ≤ 12 hours remaining  
- **SLA Breached** badge — shown when time is exceeded

The scheduler also sends automated notifications:
- At **80% of SLA time used**: warning sent to super_admin and ops_team
- At **100% (breach)**: breach notification sent; badge shown permanently

---

## 11. Reports & Export

Go to **Reports** to access:

- **Summary report** — total tasks, vendors, audit events, SLA breaches
- **Task status breakdown** — tasks grouped by current stage
- **Vendor performance** — on-time rates and quality scores per vendor
- **Export** — download the audit log as CSV (`/reports/export/audit`)

---

## 12. Settings & Administration

### App Branding

Under **Settings** → **Branding**: update the app name, logo URL, primary colour. Changes take effect immediately for all users.

### SLA Configurations

Under **Settings** → **SLA Configs**: define named SLA configs with time limits (in hours). Assign them to tasks at creation time.

### User Management

Under **Settings** → **Users**: create users, assign roles, reset passwords.

### Escalation Matrix

Under **Escalation**: define multi-level time-based escalation chains. When a task exceeds configured thresholds, the escalation fires notifications to the designated users.

### Auto-Assignment Rules

Under **Assignment Rules**: configure round-robin, load-balanced, or skill-based automatic task assignment. Rules are evaluated in priority order when a task is created.

---

## 13. Roles & Permissions

| Role | Key Permissions |
|---|---|
| `super_admin` | Full access to all features, users, settings, audit |
| `admin` | Manage vendors, tasks, forms, users |
| `ops_manager` | Approve/reject tasks at Pending Ops and Ops Review stages |
| `legal_manager` | Approve/reject tasks at Legal Review stage |
| `finance_manager` | Manage finance-related subtasks and vendors |
| `vendor_coordinator` | Create tasks, send portal links, manage vendor records |
| `viewer` | Read-only access to tasks, vendors, and reports |

---

*For technical queries, see the Developer Guide.*
