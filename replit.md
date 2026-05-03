# VendoraFlow

## Overview

Production-ready Vendor Onboarding & Task Lifecycle Management platform built as a pnpm monorepo.

## Architecture

- **Backend**: Python FastAPI (SQLAlchemy sync ORM, uvicorn 4 workers) at `/api`
- **Frontend**: React + TypeScript + Vite at `/` 
- **Database**: PostgreSQL (Drizzle for schema migrations, SQLAlchemy for Python queries)
- **API Contract**: OpenAPI spec → orval codegen → React Query hooks in `lib/api-client-react`

## Artifacts

| Artifact | Path | Description |
|---|---|---|
| `api-server` | `/api` | FastAPI backend (Python), port 8080 |
| `vendora-flow` | `/` | React frontend, port 20529 |
| `mockup-sandbox` | `/mockup-sandbox` | Component preview server |

## Key Commands

- `pnpm run typecheck` — full TypeScript check across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push Drizzle schema to PostgreSQL

## Frontend Pages

All pages built with shadcn/ui components, indigo/cyan/slate color theme:

- `/login` — Login with dark panel + testimonial
- `/dashboard` — Analytics with recharts (area/bar/pie), stat cards, activity feed
- `/vendors` — Vendor list with search/filter, status/category badges
- `/vendors/new` — Create vendor (company + contact + banking)
- `/vendors/:id` — Vendor detail with approval workflow progress bar, documents, performance
- `/tasks` — Task list with priority indicators, SLA breach alerts, due date warnings
- `/tasks/new` — Create task with vendor multi-select, form template, SLA config
- `/tasks/:id` — Task detail with comments, subtasks, colour-coded timeline audit trail (icon per action type), approve/reject actions
- `/forms` — Form template grid with publish status
- `/forms/:id` — Form builder with OCR "Extract from Doc" panel (PDF/image/txt → auto-detect fields)
- `/escalation` — Escalation Matrix builder (multi-level time-based chains, enable/disable)
- `/assignment-rules` — Auto-Assignment Rules (round-robin / load-balanced / skill-based, priority ordering)
- `/workflow-templates` — Workflow Templates (step dependency graph, apply to task → generates subtasks)
- `/departments` — Department CRUD with head assignment
- `/notifications` — Notification feed with mark-as-read, badge count in sidebar
- `/audit` — Full audit trail with entity type + action filters (including role, report_schedule, escalation_matrix, assignment_rule, workflow_template events)
- `/settings` — App branding (name/logo/colors), system settings, SLA config CRUD

## Auth

- JWT access tokens (60min) + refresh tokens (30 days) with unique `jti`
- Tokens stored in localStorage as `vendora_access` / `vendora_refresh`
- Zustand store (`lib/auth.ts`) + AuthProvider (`components/auth-provider.tsx`)
- `setAuthTokenGetter` from `@workspace/api-client-react` wires Bearer tokens to all API calls

## RBAC Roles

`super_admin`, `admin`, `ops_manager`, `legal_manager`, `finance_manager`, `vendor_coordinator`, `viewer`

## Default Credentials

- Email: `admin@vendoraflow.com`
- Password: `Admin@123`

## Backend Structure

```
artifacts/api-server/
├── app/
│   ├── main.py          # FastAPI app, auto-table-creation, seeding
│   ├── models.py        # SQLAlchemy models
│   ├── schemas.py       # Pydantic schemas
│   ├── auth.py          # JWT + bcrypt auth
│   ├── utils.py         # Shared utilities
│   └── routers/         # auth, users, vendors, forms, tasks, departments,
│                        # notifications, audit, settings, dashboard, reports,
│                        # roles, report_schedules, ocr, escalation,
│                        # assignment_rules, workflow_templates
└── run.py               # uvicorn entrypoint
```

## Frontend Structure

```
artifacts/vendora-flow/src/
├── App.tsx              # Routes (wouter) + QueryClient + AuthProvider
├── components/
│   ├── auth-provider.tsx  # Token getter setup + /me query
│   ├── layout.tsx         # Sidebar nav + PageHeader
│   └── ui/                # shadcn/ui components
├── pages/               # All page components (login + 8 protected sections)
└── lib/
    ├── auth.ts          # Zustand auth store
    └── utils.ts         # cn() utility
```

## Dependencies

Frontend additions: `zustand`, `recharts`
