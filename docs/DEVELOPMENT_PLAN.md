# WasteOS Development Plan

## Completed: Phase 0 — Project Foundation

- [x] Next.js App Router, TypeScript, Tailwind CSS v4, and `shadcn/ui` setup
- [x] Warm neutral (`#F7F6F2`) + deep forest-green (`#14532D`) design tokens and high-contrast typography
- [x] Responsive workspace shell (`AppShell` with desktop sidebar, mobile drawer, organization switcher, and profile/auth indicator)
- [x] All 7 planned routes scaffolded (`/`, `/login`, `/dashboard`, `/scan`, `/reloop`, `/ops`, `/settings`) plus loading & error boundaries
- [x] Strict Zod environment validation separating public vs. server-only secrets (`src/lib/env.ts`)
- [x] Deterministic local disposal rules engine (`src/lib/rules-engine.ts`) and item lifecycle/RBAC guards (`src/lib/lifecycle.ts`)
- [x] Unit test setup (`Vitest`) and E2E setup (`Playwright` desktop + mobile)

## Completed: Phase 1 & 1.5 — Database, Authentication & Security Hardening

- [x] 8-table PostgreSQL schema with enums, indexes, lifecycle sync triggers, append-only ledger guards, and RLS policies (`supabase/migrations/202612070001_wasteos_core.sql`)
- [x] Security Advisor remediation fixing immutable `search_path` on `private.forbid_status_event_mutation` (`supabase/migrations/202612070002_fix_mutation_fn_search_path.sql`)
- [x] Seed organizations, facility locations, and local/baseline waste rules (`supabase/seed.sql`)
- [x] Postgres RLS verification suite (`supabase/tests/rls_isolation_check.sql`) + 15 passing live authenticated RLS/lifecycle assertions
- [x] Real Supabase Auth integration (`/login`, `/api/auth/login`, `/api/auth/signup`, `/api/auth/logout`, `/api/auth/demo`, `src/proxy.ts`)
- [x] Organization switcher (`/api/workspace/select`), profile editor (`/api/profile`), and admin location management (`/api/locations`)

## Completed: Phase 2 — AI Waste Intelligence (`/scan`)

- [x] Private Supabase Storage bucket `waste-scans` with org/user path RLS policies + baseline common material rules (`supabase/migrations/202612070003_waste_scans_storage.sql`)
- [x] `@google/genai` Interactions API server client (`src/lib/gemini.ts`) using configurable `GEMINI_MODEL` (`gemini-4-hydrogen` default), Zod validation, bounded timeouts/retries, and `store: false`
- [x] Image signature & size validation (`src/lib/image-validation.ts`), per-user scan rate limiting (`src/lib/rate-limit.ts`), and `[ymin, xmin, ymax, xmax]` (`0..1000`) bounding-box validation & scaling (`src/lib/scan-schema.ts`)
- [x] Deterministic rules wiring (`accepted`, `rejected`, `requires_clarification`, `manual_review_needed`) via `evaluateWasteRules`
- [x] Authenticated Route Handlers (`POST /api/scan`, `POST /api/scan/evaluate`, `POST /api/scan/save`, `GET /api/scan/history`)
- [x] Responsive `/scan` workspace UI with upload, mobile camera capture, 3 bundled sample photos, bidirectional interactive bounding-box overlays, clarification controls, location selector, and scan history

---

## Known Phase 0–2 Boundaries & Notes

- **Live Gemini API Key:** Live AI inference via `POST /api/scan` requires setting `GEMINI_API_KEY` in `.env.local`. Without it, `POST /api/scan` safely returns `503`, while bundled sample presets clearly indicate `"Sample Demo Data"` (non-AI deterministic preview).
- **Upcoming Modules:** `/reloop` (Phase 3) and `/ops` (Phase 4) remain intentional placeholders until their dedicated phases.

---

## Upcoming Phases

### Phase 3 — ReLoop Recovery Network (`/reloop`)
- Convert eligible scanned items (`e_waste`, `reusable_donatable`, working electronics/furniture) into `recovery_listings`.
- Partner claiming, collection pickup scheduling, and verified handover (`collected -> recovered` with `weight_verified_kg` and evidence upload).
- Real-time timeline view over `status_events`.

### Phase 4 — Waste Operations & Analytics (`/ops`)
- Facility contamination hotspot reporting by `locations` and material stream.
- Editable organization `waste_rules` management UI for `org_admin`.
- Audit-ready diversion export backed strictly by verified `v_org_impact_summary` records.

### Phase 5 — Deployment, 30-Image Benchmark & Demo Readiness
- Dedicated 30-image waste & contamination evaluation benchmark.
- Automated provisioning script for demo accounts and production deployment walkthrough.
