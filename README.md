# WasteOS

**Software-only AI waste intelligence, circular recovery, and facility waste operations platform.**

WasteOS connects material identification, deterministic local disposal rules, circular reuse/repair/e-waste recovery (`ReLoop`), and building-level operations on one shared item lifecycle ledger:

`scanned -> listed -> claimed -> collected -> recovered`

Only an append-only verified recovery event (`status_events.to_status = 'recovered'`) counts toward verified recovery metrics.

---

## Current Status (Phases 0, 1, and 2)

- **Application Shell & Design System:** Next.js App Router, React, TypeScript, Tailwind CSS, and `shadcn/ui` (`base-nova`) with warm neutral surfaces (`#F7F6F2`), deep forest-green brand accents (`#14532D`), clean white cards (`#FFFFFF`), desktop sidebar, mobile drawer, organization switcher, loading boundary, and error boundary.
- **Database Schema, Storage & RLS:** 8-table PostgreSQL schema ([`202612070001_wasteos_core.sql`](./supabase/migrations/202612070001_wasteos_core.sql)), search-path remediation ([`202612070002_fix_mutation_fn_search_path.sql`](./supabase/migrations/202612070002_fix_mutation_fn_search_path.sql)), and private `waste-scans` Storage bucket with organization-scoped RLS policies + baseline material rules ([`202612070003_waste_scans_storage.sql`](./supabase/migrations/202612070003_waste_scans_storage.sql)).
- **Supabase Auth & Workspace Isolation:** Email/password sign-in, signup, server-verified cookie sessions via `@supabase/ssr` + Next.js `proxy.ts`, profile editing (`PATCH /api/profile`), and admin-gated facility location creation (`POST /api/locations`).
- **AI Waste Intelligence (`/scan`):** Server-side `@google/genai` (`client.interactions.create`, configurable `GEMINI_MODEL`, default `gemini-4-hydrogen`) multi-object material identification, `[ymin, xmin, ymax, xmax]` normalized (`0..1000`) interactive bounding-box overlays, deterministic rules evaluation (`evaluateWasteRules`), clarification prompts, private Storage uploads, and lifecycle-backed scan persistence (`POST /api/scan`, `POST /api/scan/evaluate`, `POST /api/scan/save`, `GET /api/scan/history`).
- **7 Core Routes:** `/`, `/login`, `/dashboard`, `/scan` (Phase 2 Active), `/reloop` (Phase 3 placeholder), `/ops` (Phase 4 placeholder), `/settings`.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **AI Vision:** `@google/genai` (`client.interactions.create`, structured JSON output)
- **UI & Styling:** Tailwind CSS v4, `shadcn/ui` (`@base-ui/react`), `lucide-react`
- **Validation & Forms:** Zod, React Hook Form (`@hookform/resolvers`)
- **Backend, Auth & Storage:** Next.js Route Handlers, Supabase Auth, Supabase PostgreSQL (RLS), Private Supabase Storage (`waste-scans`)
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

Required for live Gemini Vision scans (`POST /api/scan`):

- `GEMINI_API_KEY` (server-side only; obtain from Google AI Studio and place only in `.env.local`)
- `GEMINI_MODEL` (defaults to `gemini-4-hydrogen`)
- `GEMINI_MAX_OBJECTS` (defaults to `8`, configurable `1..20`)

Optional variables:

- `SUPABASE_SERVICE_ROLE_KEY` (server-side admin workflows only; never required for normal user auth or exposed to client bundles)
- `DEMO_MODE_ENABLED=false` (set to `true` only after creating real demo users in Supabase Auth and setting `DEMO_STUDENT_*`, `DEMO_PARTNER_*`, `DEMO_ADMIN_*` credentials)

### 3. Apply database migrations and seed data

Run against your Supabase Postgres instance:

1. Execute [`supabase/migrations/202612070001_wasteos_core.sql`](./supabase/migrations/202612070001_wasteos_core.sql).
2. Execute [`supabase/migrations/202612070002_fix_mutation_fn_search_path.sql`](./supabase/migrations/202612070002_fix_mutation_fn_search_path.sql).
3. Execute [`supabase/migrations/202612070003_waste_scans_storage.sql`](./supabase/migrations/202612070003_waste_scans_storage.sql).
4. Execute [`supabase/seed.sql`](./supabase/seed.sql) once on fresh tables.

### 4. Image Upload & Scanner Rules

- **Image limits:** `image/jpeg`, `image/png`, and `image/webp` only, up to `5 MB`, verified by both MIME header and file magic-byte signature (`src/lib/image-validation.ts`).
- **Bounding boxes:** Gemini returns normalized `[ymin, xmin, ymax, xmax]` integer coordinates in `0..1000`. Inverted, degenerate, or out-of-range boxes are rejected; slight border rounding is clamped before scaling to percentage overlays (`src/lib/scan-schema.ts`).
- **Rules separation:** Gemini only predicts visible object metadata; facility acceptance decisions (`accepted`, `rejected`, `requires_clarification`, `manual_review_needed`) are always computed server-side by `evaluateWasteRules` against the user's organization `waste_rules`.

### 5. Run locally & execute tests

```bash
npm run dev
```

Open `http://127.0.0.1:3000`.

Run verification checks:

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
