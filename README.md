# WasteOS

**Software-only AI waste intelligence, circular recovery, and facility waste operations platform.**

WasteOS connects material identification, deterministic local disposal rules, circular reuse/repair/e-waste recovery (`ReLoop`), and building-level operations on one shared item lifecycle ledger:

`scanned -> listed -> claimed -> collected -> recovered`

Only an append-only verified recovery event (`status_events.to_status = 'recovered'`) counts toward verified recovery metrics.

---

## Current Status (Phase 0 and Phase 1)

Phase 0 (Project Foundation) and Phase 1 (Database & Authentication) are implemented:

- **Application Shell & Design System:** Next.js App Router, React, TypeScript, Tailwind CSS, and `shadcn/ui` (`base-nova`) with warm neutral surfaces (`#F7F6F2`), deep forest-green brand accents (`#14532D`), clean white cards (`#FFFFFF`), desktop sidebar, mobile drawer, organization switcher, loading boundary, and error boundary.
- **Database Schema & RLS:** Exact 8-table PostgreSQL schema in [`supabase/migrations/202612070001_wasteos_core.sql`](./supabase/migrations/202612070001_wasteos_core.sql) with domain enums, lifecycle transition triggers, immutable append-only `status_events`, role self-escalation prevention, and Row Level Security (`RLS`) on every public table.
- **Seed & Verification Scripts:** [`supabase/seed.sql`](./supabase/seed.sql) (demo organizations, locations, and disposal rules) and [`supabase/tests/rls_isolation_check.sql`](./supabase/tests/rls_isolation_check.sql) (Postgres RLS verification tests).
- **Supabase Auth & Workspace Isolation:** Email/password sign-in, signup, server-verified cookie sessions via `@supabase/ssr`, optional isolated demo personas (`DEMO_MODE_ENABLED=true` with real Supabase Auth accounts), profile editing (`PATCH /api/profile`), and admin-gated facility location creation (`POST /api/locations`).
- **Deterministic Rules & Lifecycle Foundations:** Unit-tested TypeScript rules engine (`src/lib/rules-engine.ts`) and RBAC/lifecycle state machine (`src/lib/lifecycle.ts`).
- **7 Core Routes:** `/`, `/login`, `/dashboard`, `/scan` (Phase 2 placeholder), `/reloop` (Phase 3 placeholder), `/ops` (Phase 4 placeholder), `/settings`.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **UI & Styling:** Tailwind CSS v4, `shadcn/ui` (`@base-ui/react`), `lucide-react`
- **Validation & Forms:** Zod, React Hook Form (`@hookform/resolvers`)
- **Backend & Auth:** Next.js Route Handlers, Supabase Auth, Supabase PostgreSQL (RLS), Supabase Storage (planned in Phase 2+)
- **Testing:** Vitest (unit tests), Playwright (desktop + mobile E2E)

---

## Setup Instructions

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` (never commit `.env.local`):

```bash
cp .env.example .env.local
```

Required variables for live Supabase Auth and RLS-scoped database persistence:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable or anon key)

Optional variables:

- `SUPABASE_SERVICE_ROLE_KEY` (server-side admin workflows only; never required for normal user auth or exposed to client bundles)
- `DEMO_MODE_ENABLED=false` (set to `true` only after creating real demo users in Supabase Auth and setting `DEMO_STUDENT_*`, `DEMO_PARTNER_*`, `DEMO_ADMIN_*` credentials)
- `GEMINI_API_KEY` (reserved for Phase 2 AI Waste Scanner)

### 3. Apply the database schema and seed data

Run the migration and seed files against your Supabase Postgres instance (via Supabase CLI or SQL Editor):

1. Execute [`supabase/migrations/202612070001_wasteos_core.sql`](./supabase/migrations/202612070001_wasteos_core.sql).
2. Execute [`supabase/seed.sql`](./supabase/seed.sql).
3. Optionally verify RLS isolation with [`supabase/tests/rls_isolation_check.sql`](./supabase/tests/rls_isolation_check.sql).

### 4. Run locally

```bash
npm run dev
```

Open `http://127.0.0.1:3000`.

### 5. Run checks and tests

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

---

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [Database & RLS](./docs/DATABASE.md)
- [Development Plan](./docs/DEVELOPMENT_PLAN.md)
