# VendoraFlow — Developer Guide

**Version:** 2.0 | **Last updated:** May 2026

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Repository Structure](#2-repository-structure)
3. [Local Setup](#3-local-setup)
4. [Backend (FastAPI)](#4-backend-fastapi)
5. [Frontend (React + Vite)](#5-frontend-react--vite)
6. [API Contract & Codegen](#6-api-contract--codegen)
7. [Database Schema](#7-database-schema)
8. [Task Lifecycle — Status Flow](#8-task-lifecycle--status-flow)
9. [Vendor Portal Integration](#9-vendor-portal-integration)
10. [SLA Scheduler](#10-sla-scheduler)
11. [Audit Logging](#11-audit-logging)
12. [Authentication & RBAC](#12-authentication--rbac)
13. [Adding a New Feature](#13-adding-a-new-feature)
14. [Common Pitfalls](#14-common-pitfalls)

---

## 1. Project Overview

VendoraFlow is a production-ready vendor onboarding and task lifecycle management platform.

| Layer | Technology |
|---|---|
| Backend API | Python 3.11 · FastAPI · SQLAlchemy (sync) · uvicorn 4 workers |
| Frontend | React 18 · TypeScript · Vite · shadcn/ui · Tailwind CSS |
| Database | PostgreSQL (accessed via `DATABASE_URL`) |
| API Contract | OpenAPI 3.0 spec → orval codegen → React Query hooks |
| Monorepo | pnpm workspaces |

---

## 2. Repository Structure

```
workspace/
├── artifacts/
│   ├── api-server/              # FastAPI backend
│   │   ├── app/
│   │   │   ├── main.py          # App init, startup migrations, scheduler
│   │   │   ├── models.py        # SQLAlchemy ORM models
│   │   │   ├── schemas.py       # Pydantic request/response schemas
│   │   │   ├── auth.py          # JWT + bcrypt
│   │   │   ├── utils.py         # create_audit_log, create_notification, etc.
│   │   │   └── routers/         # One file per feature domain
│   │   └── run.py               # uvicorn entrypoint (4 workers)
│   └── vendora-flow/            # React + Vite frontend
│       └── src/
│           ├── App.tsx          # Routes (wouter) + QueryClient + AuthProvider
│           ├── components/      # Shared UI components
│           ├── pages/           # Page components (one per route)
│           └── lib/             # auth store, utils
├── lib/
│   ├── api-spec/                # openapi.yaml + orval config
│   ├── api-client-react/        # Generated hooks (do not edit manually)
│   ├── api-zod/                 # Generated Zod schemas
│   └── db/                      # Drizzle schema + migrations
└── docs/
    ├── user-manual.md           # End-user documentation
    └── developer-guide.md       # This file
```

---

## 3. Local Setup

### Prerequisites

- Node.js 20+, pnpm 9+
- Python 3.11+
- PostgreSQL (provided via Replit's `DATABASE_URL` env var)

### Environment Variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | JWT signing secret |
| `PORT` | Port for each service (set by Replit workflows) |

### Running Locally

Services are started via Replit workflows. To restart a service:

```bash
# Do NOT run pnpm dev at the workspace root — use workflow restart instead
```

### Key Commands

```bash
# Typecheck all TypeScript
pnpm run typecheck

# Regenerate API hooks from openapi.yaml (run this after any spec change)
pnpm --filter @workspace/api-spec run codegen

# Push Drizzle DB schema
pnpm --filter @workspace/db run push

# Typecheck frontend only
pnpm --filter @workspace/vendora-flow run typecheck
```

---

## 4. Backend (FastAPI)

### Entry Point — `main.py`

`main.py` handles:

1. **Auto-migrations** — `ADD COLUMN IF NOT EXISTS` statements run at startup to handle new columns without needing a Drizzle migration. Used for: `assignee_id`, `sla_reminder_sent` on `tasks`; `task_id` on `vendor_portal_tokens`.
2. **Status data migration** — Converts legacy `assigned` → `pending_vendor` and `submitted` → `pending_ops` on first boot.
3. **APScheduler** — background SLA reminder job runs every 6 hours via `BackgroundScheduler`.

### Routers

| File | Prefix | Responsibility |
|---|---|---|
| `auth.py` | `/api/auth` | Login, refresh, /me |
| `users.py` | `/api/users` | User CRUD, password |
| `vendors.py` | `/api/vendors` | Vendor CRUD, portal link generation |
| `tasks.py` | `/api/tasks` | Full task lifecycle (create, submit, approve, reject, close, comments, subtasks, audit) |
| `vendor_portal.py` | `/api/vendor-portal` | Public portal GET + submit |
| `forms.py` | `/api/forms` | Form template CRUD, fields, publish |
| `departments.py` | `/api/departments` | Department CRUD |
| `notifications.py` | `/api/notifications` | List, read, mark-all-read |
| `audit.py` | `/api/audit` | Platform-wide audit log |
| `reports.py` | `/api/reports` | Summary, export |
| `settings.py` | `/api/settings` | Branding, SLA configs, SSO |
| `roles.py` | `/api/roles` | Role management |
| `escalation.py` | `/api/escalation` | Escalation matrix CRUD |
| `assignment_rules.py` | `/api/assignment-rules` | Auto-assignment rules |
| `workflow_templates.py` | `/api/workflow-templates` | Workflow template CRUD |
| `ocr.py` | `/api/ocr` | PDF/image → field extraction |
| `report_schedules.py` | `/api/report-schedules` | Scheduled report configs |
| `dashboard.py` | `/api/dashboard` | Dashboard metrics endpoint |

### Adding a Router

1. Create `app/routers/my_feature.py`
2. Define `router = APIRouter(prefix="/my-feature", tags=["my-feature"])`
3. Import and include it in `main.py`:
   ```python
   from .routers import my_feature
   app.include_router(my_feature.router, prefix="/api")
   ```

### Utility Functions (`utils.py`)

```python
create_audit_log(db, entity_type, entity_id, action, user_id, description=None, old_value=None, new_value=None)
create_notification(db, user_id, title, message, type, entity_type, entity_id)
paginate(query, page, limit)
generate_task_id(db)  # Returns "TASK-YYYY-NNNN" — call db.flush() after db.add() before next call
```

> **Important:** `generate_task_id` uses `db.query(Task).count()`. If creating multiple tasks in a loop (e.g. subtasks), call `db.flush()` after each `db.add()` so the count increments correctly — otherwise all tasks get the same ID.

---

## 5. Frontend (React + Vite)

### Routing

Routes are defined in `App.tsx` using `wouter`. All protected pages are wrapped in `AuthProvider` which checks the JWT and redirects to `/login` if invalid.

### API Calls

Never use raw `fetch` for API data. Use the generated React Query hooks from `@workspace/api-client-react`:

```tsx
import { useGetTask, useApproveTask } from "@workspace/api-client-react";

const { data: task } = useGetTask(taskId, { query: { enabled: !!taskId } as any });
const approveMutation = useApproveTask();
await approveMutation.mutateAsync({ id: taskId, data: {} });
```

For endpoints not yet in the spec, use the local `apiFetch` helper in the page file (passes the Bearer token automatically).

### Auth Store

```ts
import { useAuthStore } from "@/lib/auth";
const { user, token, setAuth, clearAuth } = useAuthStore();
```

The store is a Zustand store persisted in `localStorage` as `vendora_access` / `vendora_refresh`.

### Base URL

The app is mounted at a path prefix (not root `/` in all environments). Always use:

```ts
const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
const API = `${BASE}/api`;
```

Never hardcode `/api/...` — it will break in production where the path prefix applies.

---

## 6. API Contract & Codegen

The OpenAPI spec lives at `lib/api-spec/openapi.yaml`. This is the **source of truth** for API types.

### Workflow

1. Update `openapi.yaml` (add/modify schemas, paths, parameters)
2. Run codegen: `pnpm --filter @workspace/api-spec run codegen`
3. This regenerates:
   - `lib/api-client-react/src/generated/api.ts` — React Query hooks
   - `lib/api-client-react/src/generated/api.schemas.ts` — TypeScript types
   - `lib/api-zod/src/generated/` — Zod validators

### Schema Conventions

- Use `type: ["string", "null"]` for nullable fields (not `nullable: true`)
- Enum fields use inline `enum:` arrays
- `required:` lists only truly required fields
- Response schemas use camelCase field names (Pydantic `alias_generator` handles snake_case → camelCase conversion)

### Generated Types

After codegen, the frontend gets fully typed hooks:

```ts
// Auto-generated types include new enum values immediately after codegen
const TaskStatus = {
  pending_vendor: "pending_vendor",
  pending_ops: "pending_ops",
  ops_review: "ops_review",
  legal_review: "legal_review",
  approved: "approved",
  closed: "closed",
  rejected: "rejected",
  // ...
}
```

---

## 7. Database Schema

Schema is defined two ways:
- **Drizzle** (`lib/db/`) — for TypeScript migrations; run `pnpm --filter @workspace/db run push`
- **SQLAlchemy models** (`app/models.py`) — for Python ORM access

### Key Models

#### Task

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | |
| `task_id` | varchar unique | Format: `TASK-YYYY-NNNN` |
| `title` | varchar | |
| `status` | varchar | See status flow below |
| `priority` | varchar | low / medium / high / critical |
| `form_id` | FK → forms | Questionnaire template |
| `parent_task_id` | FK → tasks | Set for subtasks |
| `assigned_by_id` | FK → users | Creator |
| `assignee_id` | FK → users | Current assignee |
| `department_id` | FK → departments | |
| `sla_config_id` | FK → sla_configs | |
| `sla_breached` | boolean | |
| `sla_reminder_sent` | boolean | Prevents duplicate SLA notifications |
| `rejection_reason` | text | |
| `form_data` | JSONB | Vendor questionnaire responses |
| `due_date` | timestamp | |

#### VendorPortalToken

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | |
| `token` | varchar unique | 32-char hex |
| `vendor_id` | FK → vendors | |
| `form_id` | FK → forms | |
| `task_id` | FK → tasks | Links portal submission to task |
| `is_used` | boolean | Reset to False on send-back-to-vendor |
| `expires_at` | timestamp | |
| `message` | text | Optional message shown to vendor |

#### AuditLog

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | |
| `entity_type` | varchar | "task", "vendor", "user", etc. |
| `entity_id` | integer | |
| `action` | varchar | See action types below |
| `user_id` | FK → users | Null for system events |
| `description` | text | Human-readable summary |
| `old_value` | JSONB | State before change |
| `new_value` | JSONB | State after change |
| `ip_address` | varchar | |
| `created_at` | timestamp | |

---

## 8. Task Lifecycle — Status Flow

```
pending_vendor
    │
    │ (vendor submits via portal)
    ▼
pending_ops
    │                    ┌─ reject ──► pending_vendor (resets portal token)
    │ (ops approves)     │
    ▼                    │
ops_review
    │                    ┌─ reject ──► rejected (permanent)
    │ (ops approves)     │
    ▼
legal_review
    │                    ┌─ reject ──► rejected (permanent)
    │ (legal approves)   │
    ▼
approved  ──► auto-creates 4 subtasks (Legal, Security, IT, Finance)
    │
    │ (all subtasks closed)
    ▼
closed  (triggered automatically by _check_auto_close_parent)
```

### Subtask Auto-Creation

Triggered when `legal_review` is approved. Implemented in `_create_subtasks(task, creator, db)` in `tasks.py`:

```python
dept_names = ["Legal", "Security", "IT", "Finance"]
# Queries departments by name, creates one Task per department
# IMPORTANT: call db.flush() after each db.add() to avoid duplicate task_id
```

### Auto-Close Parent

`_check_auto_close_parent(db, parent_id, current_user)` is called whenever a subtask is patched to `closed`. It queries all siblings and, if all are closed, sets the parent to `closed` and creates an `auto_closed` audit entry.

---

## 9. Vendor Portal Integration

### Flow

1. Coordinator calls `POST /api/vendors/{id}/portal-link` with `{ formId, taskId, message, expiryDays }` → returns `{ portalUrl, token, taskId }`
2. Token stored in `vendor_portal_tokens` with `task_id` linked
3. Vendor opens `/vendor-portal/{token}` — public route, no auth
4. `GET /api/vendor-portal/{token}` returns form fields + task info (title, status, rejection reason)
5. Vendor submits `POST /api/vendor-portal/{token}/submit` with `{ formData }` → saves to `task.form_data`, sets `task.status = pending_ops`, marks token `is_used = True`

### Send-Back Flow

When ops rejects at `pending_ops`:
1. `task.status` → `pending_vendor`
2. `task.rejection_reason` set
3. Most recent portal token for this task has `is_used` reset to `False` → vendor can resubmit on the same link

---

## 10. SLA Scheduler

Defined in `main.py`, runs every 6 hours via APScheduler `BackgroundScheduler`.

```python
def run_sla_reminders():
    # Opens a fresh DB session
    # Queries tasks where not sla_breached and not sla_reminder_sent
    #   and status not in [approved, closed, rejected]
    # Uses task.updated_at as phase-start time
    # Compares against sla_config.duration_hours
    # At 80%: sends warning notification
    # At 100%: sets task.sla_breached=True, sends breach notification
    # Sets task.sla_reminder_sent=True after first notification to avoid repeats
```

Recipients: all users with role `super_admin` or `ops_team`.

---

## 11. Audit Logging

### Creating an Entry

```python
from ..utils import create_audit_log

create_audit_log(
    db,
    entity_type="task",
    entity_id=task.id,
    action="approved_pending_ops",   # Use consistent action name
    user_id=current_user.id,
    description=f"Task '{task.title}' approved by {current_user.full_name}; moved to ops_review",
)
```

### Action Name Conventions

| Action | When |
|---|---|
| `created` | New task created |
| `submitted` | Vendor submits via portal |
| `approved_pending_ops` | Approved at pending_ops → ops_review |
| `approved_ops_review` | Approved at ops_review → legal_review |
| `approved_legal_review` | Approved at legal_review → approved |
| `rejected_to_vendor` | Rejected at pending_ops → pending_vendor |
| `rejected` | Permanent rejection |
| `closed` | Manually closed |
| `auto_closed` | Closed by _check_auto_close_parent |
| `updated` | Field update |
| `subtask_created` | Subtask added |

### Retrieving Audit Logs

- Task-specific: `GET /api/tasks/{id}/audit` → `AuditLog[]` (descending by created_at)
- Platform-wide: `GET /api/audit` → paginated `AuditLogListResponse` (filtered by entity_type, action, user_id)

### Frontend Timeline

The **Audit Log** tab on the task detail page (`tasks/[id].tsx`) renders a vertical timeline. Each action maps to a colour + icon via `AUDIT_ACTION_CONFIG`. To add a new action style, add an entry to this constant:

```ts
const AUDIT_ACTION_CONFIG: Record<string, AuditActionConfig> = {
  my_new_action: { Icon: SomeIcon, color: "text-teal-400", bg: "bg-teal-500/20", label: "My Action" },
  // ...
};
```

---

## 12. Authentication & RBAC

### JWT Flow

1. `POST /api/auth/login` → `{ accessToken, refreshToken }`
2. Access tokens expire in 60 minutes; refresh tokens in 30 days
3. Each refresh token has a unique `jti` (prevents replay after revocation)
4. `POST /api/auth/refresh` → new access token

### Protecting a Route

```python
from ..auth import get_current_user

@router.get("/protected")
def my_route(current_user=Depends(get_current_user)):
    ...
```

### Role Checking

```python
from ..auth import require_roles

@router.post("/admin-only")
def admin_route(current_user=Depends(require_roles(["super_admin", "admin"]))):
    ...
```

### Frontend Auth Check

The `AuthProvider` component runs `GET /api/auth/me` on mount. If it fails (401), the user is redirected to `/login`. The Zustand store (`lib/auth.ts`) holds `user` and `token`.

---

## 13. Adding a New Feature

### Checklist

1. **Model** — add columns to `app/models.py` (SQLAlchemy) AND `lib/db/schema.ts` (Drizzle)
2. **Auto-migration** — for non-breaking additions, add `ALTER TABLE … ADD COLUMN IF NOT EXISTS` in `main.py` startup block
3. **Schema** — add request/response Pydantic models in `app/schemas.py`
4. **Router** — implement endpoint(s) in `app/routers/`
5. **OpenAPI spec** — update `lib/api-spec/openapi.yaml` with new paths and schemas
6. **Codegen** — run `pnpm --filter @workspace/api-spec run codegen`
7. **Frontend** — use the generated hooks; update UI components
8. **Audit log** — call `create_audit_log` for any state-changing operation
9. **Typecheck** — run `pnpm run typecheck` and fix any errors

### Example: Adding a New Task Field

```python
# 1. models.py
class Task(Base):
    # ...
    my_new_field = Column(String, nullable=True)

# 2. main.py startup
cur.execute("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS my_new_field VARCHAR")

# 3. schemas.py
class TaskOut(BaseModel):
    myNewField: Optional[str] = None

# 4. openapi.yaml
#    Under Task schema:
#      myNewField:
#        type: ["string", "null"]

# 5. Run codegen
# pnpm --filter @workspace/api-spec run codegen
```

---

## 14. Common Pitfalls

### Duplicate Task IDs in Subtask Loop

`generate_task_id` reads `db.query(Task).count()`. When creating multiple tasks in a loop, you **must** call `db.flush()` after each `db.add()` to increment the count before the next call:

```python
for dept in depts:
    sub = Task(task_id=generate_task_id(db), ...)
    db.add(sub)
    db.flush()  # ← critical: without this all subtasks get the same ID
```

### Hard-coded Ports

All services bind to the `PORT` environment variable. Never hardcode a port number in dev server config — it causes conflicts in Replit's multi-artifact routing.

### Root-Relative URLs

Do not use `/api/...` in frontend fetch calls. Always use:

```ts
const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
const url = `${BASE}/api/my-endpoint`;
```

### Running pnpm dev at Root

Do NOT run `pnpm dev` at the workspace root. Individual services are managed by Replit workflows with their own `PORT` and `BASE_PATH` env vars. Use `restart_workflow` or the workflow UI instead.

### Pre-existing TypeScript Errors

Two known pre-existing TS errors exist and must NOT be touched:
- `src/pages/dashboard.tsx:196` — Math.max spread
- `src/pages/forms/[id].tsx:129` — FormField type

These do not affect runtime behaviour.

### OpenAPI Nullable Fields

Use `type: ["string", "null"]` syntax — not `nullable: true`. The orval generator handles the former correctly; the latter may produce unexpected types.

---

*For end-user documentation, see the User Manual.*
