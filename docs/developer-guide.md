# VendoraFlow — Developer Guide

**Version:** 2.1 | **Last updated:** May 2026

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Repository Structure](#2-repository-structure)
3. [Architecture Diagram](#3-architecture-diagram)
4. [Local Setup](#4-local-setup)
5. [Backend (FastAPI)](#5-backend-fastapi)
6. [Frontend (React + Vite)](#6-frontend-react--vite)
7. [API Contract & Codegen](#7-api-contract--codegen)
8. [Database Schema](#8-database-schema)
9. [Task Lifecycle — Status Flow](#9-task-lifecycle--status-flow)
10. [Vendor Portal Integration](#10-vendor-portal-integration)
11. [SLA Scheduler](#11-sla-scheduler)
12. [Audit Logging](#12-audit-logging)
13. [Authentication & RBAC](#13-authentication--rbac)
14. [Adding a New Feature](#14-adding-a-new-feature)
15. [Common Pitfalls](#15-common-pitfalls)
16. [Unit Testing](#16-unit-testing)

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
│           └── lib/             # auth store, utils, export helpers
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

## 3. Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              BROWSER / CLIENT                               │
│                                                                             │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │             React + Vite SPA  (vendora-flow)                          │  │
│  │                                                                       │  │
│  │  wouter routing · shadcn/ui · Tailwind CSS · recharts                 │  │
│  │  Zustand (auth store) · React Query (server state)                    │  │
│  │                                                                       │  │
│  │  Pages: dashboard · analytics · reports · tasks · vendors · forms     │  │
│  │  Generated hooks from @workspace/api-client-react (orval)             │  │
│  └─────────────────────────────┬─────────────────────────────────────────┘  │
└────────────────────────────────│────────────────────────────────────────────┘
                                 │  HTTP/JSON  (all traffic via reverse proxy)
                                 ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                       REVERSE PROXY  ( :80 )                                │
│                                                                             │
│       /api/*  ──────────────────────────────►  FastAPI  :8080              │
│       /*  (all other)  ─────────────────────►  Vite dev server  :$PORT     │
└──────────────────┬──────────────────────────────────────┬───────────────────┘
                   │                                      │
      ┌────────────▼────────────┐            ┌────────────▼──────────────┐
      │  FastAPI  ( :8080 )     │            │  Vite Dev Server           │
      │  4 uvicorn workers      │            │  HMR · TypeScript · Vite   │
      │                         │            └────────────────────────────┘
      │  ┌─────────────────┐   │
      │  │  17 API Routers │   │            ┌────────────────────────────┐
      │  │  auth           │   │            │  lib/api-spec              │
      │  │  tasks          │   │            │  openapi.yaml              │
      │  │  vendors        │   │            │        │                   │
      │  │  forms          │   │            │        │ orval codegen     │
      │  │  audit          │   │            │        ▼                   │
      │  │  reports        │   │            │  lib/api-client-react      │
      │  │  analytics      │   │            │  (React Query hooks)       │
      │  │  …              │   │            │                            │
      │  └─────────────────┘   │            │  lib/api-zod               │
      │                         │            │  (Zod validators)          │
      │  ┌─────────────────┐   │            └────────────────────────────┘
      │  │  SQLAlchemy ORM │   │
      │  │  (sync session) │   │
      │  └────────┬────────┘   │
      │           │             │
      │  ┌────────▼────────┐   │
      │  │  APScheduler    │   │
      │  │  SLA job (6 h)  │   │
      │  └─────────────────┘   │
      └────────────┬────────────┘
                   │
      ┌────────────▼────────────────────────────────────────────────────┐
      │                   PostgreSQL  ( DATABASE_URL )                   │
      │                                                                  │
      │  tasks  ·  vendors  ·  users  ·  forms  ·  departments          │
      │  audit_logs  ·  notifications  ·  vendor_portal_tokens          │
      │  sla_configs  ·  roles  ·  escalation_matrix                    │
      │  report_schedules  ·  workflow_templates  ·  assignment_rules   │
      └──────────────────────────────────────────────────────────────────┘
```

### Data Flow Summary

| Request | Path |
|---|---|
| User logs in | Browser → Proxy → FastAPI `/api/auth/login` → JWT returned |
| Page loads data | React Query hook → Proxy → FastAPI router → SQLAlchemy → PostgreSQL |
| Vendor submits form | Public portal → `POST /api/vendor-portal/{token}/submit` → task status updated |
| SLA breach | APScheduler (every 6 h) → queries tasks → creates notifications |
| Frontend types | `openapi.yaml` → orval codegen → typed hooks in `@workspace/api-client-react` |

---

## 4. Local Setup

### System Requirements

| Tool | Minimum Version | Notes |
|---|---|---|
| Node.js | 20.x LTS | Required for pnpm and Vite |
| pnpm | 9.x | `npm install -g pnpm@9` |
| Python | 3.11+ | Required for FastAPI |
| PostgreSQL | 14+ | Provided automatically by Replit |
| Git | 2.x | Standard version control |

### One-Time Setup (Fresh Clone)

```bash
# 1. Install all Node.js workspace packages
pnpm install

# 2. Install Python dependencies
pip install -r artifacts/api-server/requirements.txt

# 3. Push Drizzle schema to the database
pnpm --filter @workspace/db run push

# 4. Verify DATABASE_URL and SESSION_SECRET are set
echo $DATABASE_URL | cut -c1-20   # should print  postgresql://...
```

### Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | Full PostgreSQL connection string, e.g. `postgresql://user:pass@host:5432/db` |
| `SESSION_SECRET` | Yes | JWT signing secret — minimum 32 random characters |
| `PORT` | Auto | Set per-service by Replit workflows — **never hardcode this** |

> In Replit, `DATABASE_URL` and `SESSION_SECRET` are managed as secrets. Do not commit them to source control. To add a secret: open the Secrets panel in Replit and add the key/value pair.

### Running Services

Services are managed by Replit workflows, **not** by `pnpm dev` at the root. Each service has its own workflow that injects `PORT` and `BASE_PATH` automatically.

| Service | Workflow Name | Command |
|---|---|---|
| FastAPI backend | `artifacts/api-server: API Server` | `python run.py` |
| React + Vite frontend | `artifacts/vendora-flow: web` | `pnpm --filter @workspace/vendora-flow run dev` |

To restart a service after code changes, use the Replit workflow panel, or trigger it via the agent. Do **not** shell out to `pnpm dev`.

```bash
# Verify the API is reachable through the proxy
curl -s localhost:80/api/healthz

# Check which Python processes are running
ps aux | grep uvicorn

# Tail the most recent API server log
ls -t /tmp/logs/ | head -5
```

### Seed / Default Accounts

The database seeds itself automatically on first boot via `main.py`'s startup block.

| Account | Email | Password | Role |
|---|---|---|---|
| Admin | `admin@vendoraflow.com` | `Admin@123` | super_admin |
| Ops | `ops@vendoraflow.com` | `Pass@123` | ops_team |
| Legal | `legal@vendoraflow.com` | `Pass@123` | legal_team |
| Finance | `finance@vendoraflow.com` | `Pass@123` | finance_team |
| Security | `security@vendoraflow.com` | `Pass@123` | security_team |
| IT | `it@vendoraflow.com` | `Pass@123` | it_team |

Default departments created on startup: **Legal, Security, IT, Finance**. Default SLA config (48 h) and escalation chain are also inserted if missing.

### Key Development Commands

```bash
# Full TypeScript check (builds libs, then checks all leaf packages)
pnpm run typecheck

# Frontend-only typecheck (faster during active development)
pnpm --filter @workspace/vendora-flow run typecheck

# Regenerate API client after any change to openapi.yaml
pnpm --filter @workspace/api-spec run codegen

# Push Drizzle schema changes to the database
pnpm --filter @workspace/db run push

# Inspect the database directly (requires DATABASE_URL)
psql $DATABASE_URL

# Run Python linter
cd artifacts/api-server && ruff check app/

# Format Python code
cd artifacts/api-server && ruff format app/
```

### IDE Setup (VS Code)

Recommended extensions:

- **Python** (`ms-python.python`) with Pylance for type inference
- **Tailwind CSS IntelliSense** (`bradlc.vscode-tailwindcss`)
- **ESLint** (`dbaeumer.vscode-eslint`)
- **Prettier** (`esbenp.prettier-vscode`)

Suggested `.vscode/settings.json`:

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "[python]": { "editor.defaultFormatter": "ms-python.python" },
  "python.pythonPath": "/usr/bin/python3",
  "tailwindCSS.experimental.classRegex": [["cn\\(([^)]*)\\)", "\"([^\"]*)\""]],
  "typescript.tsdk": "node_modules/typescript/lib"
}
```

---

## 5. Backend (FastAPI)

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

## 6. Frontend (React + Vite)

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

### PDF Export

Analytics pages use the shared `exportPageAsPDF` utility from `@/lib/export-pdf`:

```ts
import { exportPageAsPDF } from "@/lib/export-pdf";

// Capture the element with id="my-section" and open the print dialog
exportPageAsPDF("my-section", "VendoraFlow — My Report");
```

The utility injects a temporary `@media print` stylesheet that hides everything except the target element, then calls `window.print()` and cleans up. The `@page` rule sets A4 landscape with 10 mm margins.

---

## 7. API Contract & Codegen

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

## 8. Database Schema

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

## 9. Task Lifecycle — Status Flow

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

## 10. Vendor Portal Integration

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

## 11. SLA Scheduler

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

## 12. Audit Logging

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

## 13. Authentication & RBAC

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

## 14. Adding a New Feature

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

## 15. Common Pitfalls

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

## 16. Unit Testing

### Backend — pytest

The API server uses **pytest** with **httpx** (async test client) and a separate test database.

#### Setup

```bash
cd artifacts/api-server
pip install pytest pytest-asyncio httpx factory-boy

# Create a dedicated test database (uses DATABASE_URL with _test suffix by convention)
export TEST_DATABASE_URL="postgresql://user:pass@host:5432/vendora_test"
```

#### Conftest

```python
# artifacts/api-server/tests/conftest.py
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi.testclient import TestClient
from app.main import app, get_db
from app.models import Base
import os

TEST_DB = os.getenv("TEST_DATABASE_URL", "sqlite:///./test.db")

engine = create_engine(TEST_DB, connect_args={"check_same_thread": False} if "sqlite" in TEST_DB else {})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(autouse=True)
def setup_database():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)

@pytest.fixture
def db():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()

@pytest.fixture
def client(db):
    def override_get_db():
        yield db
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()

@pytest.fixture
def admin_token(client):
    res = client.post("/api/auth/login", json={"email": "admin@vendoraflow.com", "password": "Admin@123"})
    return res.json()["accessToken"]

@pytest.fixture
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}
```

#### Example: Auth Tests

```python
# artifacts/api-server/tests/test_auth.py
def test_login_success(client):
    res = client.post("/api/auth/login", json={
        "email": "admin@vendoraflow.com",
        "password": "Admin@123"
    })
    assert res.status_code == 200
    data = res.json()
    assert "accessToken" in data
    assert "refreshToken" in data

def test_login_wrong_password(client):
    res = client.post("/api/auth/login", json={
        "email": "admin@vendoraflow.com",
        "password": "wrongpassword"
    })
    assert res.status_code == 401

def test_login_unknown_email(client):
    res = client.post("/api/auth/login", json={
        "email": "nobody@example.com",
        "password": "Admin@123"
    })
    assert res.status_code == 401

def test_me_returns_user(client, auth_headers):
    res = client.get("/api/auth/me", headers=auth_headers)
    assert res.status_code == 200
    assert res.json()["email"] == "admin@vendoraflow.com"

def test_me_without_token_is_401(client):
    res = client.get("/api/auth/me")
    assert res.status_code == 401
```

#### Example: Task Lifecycle Tests

```python
# artifacts/api-server/tests/test_tasks.py
import pytest

@pytest.fixture
def vendor(client, auth_headers):
    res = client.post("/api/vendors", headers=auth_headers, json={
        "companyName": "Acme Corp",
        "contactName": "Jane Doe",
        "contactEmail": "jane@acme.com",
        "category": "new",
    })
    assert res.status_code == 201
    return res.json()

@pytest.fixture
def task(client, auth_headers, vendor):
    res = client.post("/api/tasks", headers=auth_headers, json={
        "title": "Onboard Acme Corp",
        "vendorId": vendor["id"],
        "priority": "medium",
    })
    assert res.status_code == 201
    return res.json()

def test_create_task_sets_pending_vendor_status(task):
    assert task["status"] == "pending_vendor"

def test_task_has_generated_id(task):
    assert task["taskId"].startswith("TASK-")

def test_get_task_by_id(client, auth_headers, task):
    res = client.get(f"/api/tasks/{task['id']}", headers=auth_headers)
    assert res.status_code == 200
    assert res.json()["id"] == task["id"]

def test_approve_pending_ops_moves_to_ops_review(client, auth_headers, task):
    # Simulate vendor submission first
    patch = client.patch(f"/api/tasks/{task['id']}", headers=auth_headers,
                         json={"status": "pending_ops"})
    assert patch.status_code == 200

    approve = client.post(f"/api/tasks/{task['id']}/approve", headers=auth_headers, json={})
    assert approve.status_code == 200
    assert approve.json()["status"] == "ops_review"

def test_reject_creates_audit_entry(client, auth_headers, task):
    client.patch(f"/api/tasks/{task['id']}", headers=auth_headers,
                 json={"status": "pending_ops"})
    client.post(f"/api/tasks/{task['id']}/reject", headers=auth_headers,
                json={"reason": "Incomplete documents"})
    audit = client.get(f"/api/tasks/{task['id']}/audit", headers=auth_headers)
    actions = [e["action"] for e in audit.json()]
    assert "rejected_to_vendor" in actions

def test_list_tasks_returns_paginated(client, auth_headers, task):
    res = client.get("/api/tasks?page=1&limit=10", headers=auth_headers)
    assert res.status_code == 200
    body = res.json()
    assert "data" in body
    assert "meta" in body
    assert body["meta"]["total"] >= 1
```

#### Example: Vendor Tests

```python
# artifacts/api-server/tests/test_vendors.py

def test_create_vendor(client, auth_headers):
    res = client.post("/api/vendors", headers=auth_headers, json={
        "companyName": "TestCo",
        "contactName": "Bob",
        "contactEmail": "bob@testco.com",
        "category": "new",
    })
    assert res.status_code == 201
    assert res.json()["companyName"] == "TestCo"

def test_vendor_id_format(client, auth_headers):
    res = client.post("/api/vendors", headers=auth_headers, json={
        "companyName": "IDCheck Inc",
        "contactName": "Alice",
        "contactEmail": "alice@idcheck.com",
        "category": "existing",
    })
    vendor = res.json()
    assert vendor["vendorId"].startswith("VND-")

def test_list_vendors_pagination(client, auth_headers):
    for i in range(5):
        client.post("/api/vendors", headers=auth_headers, json={
            "companyName": f"Vendor {i}",
            "contactName": "Test",
            "contactEmail": f"v{i}@test.com",
            "category": "new",
        })
    res = client.get("/api/vendors?page=1&limit=3", headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert len(data["data"]) <= 3
    assert data["meta"]["total"] >= 5

def test_update_vendor_approval_status(client, auth_headers):
    create = client.post("/api/vendors", headers=auth_headers, json={
        "companyName": "ApproveCo",
        "contactName": "Charlie",
        "contactEmail": "charlie@approveco.com",
        "category": "preferred",
    })
    vid = create.json()["id"]
    patch = client.patch(f"/api/vendors/{vid}", headers=auth_headers,
                         json={"approvalStatus": "approved"})
    assert patch.status_code == 200
    assert patch.json()["approvalStatus"] == "approved"
```

#### Running Backend Tests

```bash
cd artifacts/api-server
pytest tests/ -v

# Run a single test file
pytest tests/test_tasks.py -v

# Run with coverage report
pytest tests/ --cov=app --cov-report=term-missing
```

---

### Frontend — Vitest

The frontend uses **Vitest** (bundled with Vite) and **React Testing Library**.

#### Setup

```bash
pnpm --filter @workspace/vendora-flow add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
```

Add to `artifacts/vendora-flow/vite.config.ts`:

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
```

Create the setup file:

```ts
// artifacts/vendora-flow/src/test/setup.ts
import "@testing-library/jest-dom";
```

#### Example: Utility Function Tests

```ts
// artifacts/vendora-flow/src/lib/__tests__/export-pdf.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { exportPageAsPDF } from "../export-pdf";

describe("exportPageAsPDF", () => {
  beforeEach(() => {
    vi.spyOn(window, "print").mockImplementation(() => {});
    document.getElementById("__vf_print_css")?.remove();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.getElementById("__vf_print_css")?.remove();
  });

  it("injects a print style element into the document head", () => {
    exportPageAsPDF("my-section", "Test Title");
    const style = document.getElementById("__vf_print_css");
    expect(style).not.toBeNull();
    expect(style?.textContent).toContain("#my-section");
  });

  it("sets the document title before printing", () => {
    exportPageAsPDF("my-section", "My Report Title");
    expect(document.title).toBe("My Report Title");
  });

  it("calls window.print once", () => {
    exportPageAsPDF("my-section", "Test");
    expect(window.print).toHaveBeenCalledTimes(1);
  });

  it("removes previous print style before adding a new one", () => {
    exportPageAsPDF("section-a", "First");
    exportPageAsPDF("section-b", "Second");
    const styles = document.querySelectorAll("#__vf_print_css");
    expect(styles.length).toBe(1);
    expect(styles[0].textContent).toContain("section-b");
  });
});
```

#### Example: Component Render Tests

```tsx
// artifacts/vendora-flow/src/components/__tests__/badge.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge } from "@/components/ui/badge";

describe("Badge", () => {
  it("renders children", () => {
    render(<Badge>Active</Badge>);
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("applies variant class for destructive", () => {
    const { container } = render(<Badge variant="destructive">Error</Badge>);
    expect(container.firstChild).toHaveClass("destructive");
  });
});
```

#### Example: Auth Store Tests

```ts
// artifacts/vendora-flow/src/lib/__tests__/auth.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { useAuthStore } from "../auth";

describe("useAuthStore", () => {
  beforeEach(() => {
    useAuthStore.getState().clearAuth();
    localStorage.clear();
  });

  it("starts with null user and token", () => {
    const { user, token } = useAuthStore.getState();
    expect(user).toBeNull();
    expect(token).toBeNull();
  });

  it("setAuth persists token and user", () => {
    const mockUser = { id: 1, email: "test@example.com", role: "admin" };
    useAuthStore.getState().setAuth(mockUser as any, "access-token", "refresh-token");
    const { user, token } = useAuthStore.getState();
    expect(user).toEqual(mockUser);
    expect(token).toBe("access-token");
  });

  it("clearAuth resets all state", () => {
    const mockUser = { id: 1, email: "test@example.com", role: "admin" };
    useAuthStore.getState().setAuth(mockUser as any, "tok", "ref");
    useAuthStore.getState().clearAuth();
    const { user, token } = useAuthStore.getState();
    expect(user).toBeNull();
    expect(token).toBeNull();
  });
});
```

#### Running Frontend Tests

```bash
# Run all tests
pnpm --filter @workspace/vendora-flow run test

# Watch mode (re-runs on file change)
pnpm --filter @workspace/vendora-flow run test -- --watch

# With coverage
pnpm --filter @workspace/vendora-flow run test -- --coverage
```

Add to `artifacts/vendora-flow/package.json` scripts:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

---

*For end-user documentation, see the User Manual.*
