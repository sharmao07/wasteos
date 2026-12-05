# WasteOS Development Plan

## Completed: Phase 0 — Project Foundation

- [x] Next.js App Router, TypeScript, Tailwind CSS v4, and `shadcn/ui` setup
- [x] Warm neutral (`#F7F6F2`) + deep forest-green (`#14532D`) design tokens and high-contrast typography
- [x] Responsive workspace shell (`AppShell` with desktop sidebar, mobile drawer, organization switcher, and profile/auth indicator)
- [x] All 7 planned routes scaffolded (`/`, `/login`, `/dashboard`, `/scan`, `/reloop`, `/ops`, `/settings`) plus loading & error boundaries
- [x] Strict Zod environment validation separating public vs. server-only secrets (`src/lib/env.ts`)
- [x] Deterministic local disposal rules engine (`src/lib/rules-engine.ts`) and item lifecycle/RBAC guards (`src/lib/lifecycle.ts`)
- [x] Unit test setup (`Vitest`) and E2E setup (`Playwright` desktop + mobile)

## Completed: Phase 1 — Database & Authentication

- [x] 8-table PostgreSQL schema with enums, indexes, lifecycle sync triggers, append-only ledger guards, and RLS policies (`supabase/migrations/202612070001_wasteos_core.sql`)
- [x] Seed organizations, facility locations, and local/baseline waste rules (`supabase/seed.sql`)
- [x] Postgres RLS verification suite (`supabase/tests/rls_isolation_check.sql`)
- [x] Real Supabase Auth integration (`/login`, `/api/auth/login`, `/api/auth/signup`, `/api/auth/logout`, `/api/auth/demo`, `src/proxy.ts`)
- [x] Organization switcher (`/api/workspace/select`), profile editor (`/api/profile`), and admin location management (`/api/locations`)
- [x] Technical documentation (`README.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/DEVELOPMENT_PLAN.md`)

---

## Known Phase 0–1 Limitations (Intentional Scope Boundaries)

- **Placeholder Feature Modules:** `/scan` (AI Waste Scanner), `/reloop` (ReLoop Recovery Marketplace), and `/ops` (Facility Operations Analytics) intentionally display phased scope placeholders until Phases 2–4.
- **External Supabase Provisioning:** Live authentication, database reads/writes, and RLS integration tests require pointing `.env.local` to a provisioned Supabase project with migration + seed SQL applied. Until configured, `/api/health` and the UI clearly report missing credentials instead of simulating elevated database state.
- **Seeded Demo Users:** Demo persona login on `/login` (`DEMO_MODE_ENABLED=true`) expects provisioned `auth.users` accounts (`student`, `partner`, `org_admin`) configured via server environment variables.

---

## Upcoming Phases

### Phase 2 — AI Waste Intelligence (`/scan`)
- Upload waste item photos to Supabase Storage (`waste-scans` bucket with signed URLs and size/type validation).
- Server-side `@google/genai` structured vision identification (`box_2d`, materials, condition, contamination, hazards, confidence).
- Wire detected objects through `evaluateWasteRules` against the active organization's `waste_rules` and create real `items` + initial `status_events`.
- Human clarification workflow for low-confidence (`< 0.70`) or contaminated items.

### Phase 3 — ReLoop Recovery Network (`/reloop`)
- Convert eligible scanned items (`e_waste`, `reusable_donatable`, working electronics/furniture) into `recovery_listings`.
- Partner claiming, collection pickup scheduling, and verified handover (`collected -> recovered` with `weight_verified_kg` and evidence upload).
- Real-time timeline view over `status_events`.

### Phase 4 — Waste Operations & Analytics (`/ops`)
- Facility contamination hotspot reporting by `locations` and material stream.
- Editable organization `waste_rules` management UI for `org_admin`.
- Audit-ready diversion export backed strictly by verified `v_org_impact_summary` records.

### Phase 5 — Deployment & Demo Readiness
- Automated provisioning script for Supabase Storage buckets + verified demo accounts (`student`, `partner`, `org_admin`).
- Production deployment checks, E2E authenticated flows against test Supabase project, and submission demo walkthrough.
