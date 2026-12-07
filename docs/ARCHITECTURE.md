# WasteOS Architecture

## Design Principles

1. **100% Software Product:** No physical bin hardware, actuators, or separate Python/FastAPI backend. All backend logic runs inside Next.js Route Handlers and Server Components backed by Supabase.
2. **Single Item Ledger:** AI Waste Intelligence (`/scan`), ReLoop Recovery (`/reloop`), and Waste Operations (`/ops`) share the same `items`, `recovery_listings`, and append-only `status_events` records.
3. **Deterministic Policy Decisions:** Gemini Vision outputs structured material observations (`DetectedWasteItem`) via `@google/genai` `client.interactions.create`, while local disposal routing (`evaluateWasteRules`) is deterministic TypeScript backed by organization `waste_rules`. Gemini never decides or overrides facility acceptance policies.
4. **PostgreSQL & Storage RLS as Authoritative Security Boundary:** Application checks complement—but never replace—Supabase RLS policies and PostgreSQL triggers.

---

## Application Routes

| Route | Status | Purpose |
| --- | --- | --- |
| `/` | Active (Phase 0/1) | Public landing page introducing the 3 connected experiences and item lifecycle |
| `/login` | Active (Phase 1) | Supabase email/password sign-in, signup, and optional real-session demo personas |
| `/dashboard` | Active (Phase 0/1) | Workspace overview: active org details, setup readiness, and module navigation |
| `/scan` | Active (Phase 2) | AI Waste Intelligence scanner: photo/camera upload, 3 bundled sample presets, interactive bounding-box overlays, clarification flow, and scan persistence |
| `/reloop` | Phase 3 Placeholder | Planned ReLoop recovery marketplace and partner handover workflow |
| `/ops` | Phase 4 Placeholder | Planned facility analytics, building contamination, and verified recovery reports |
| `/settings` | Active (Phase 1) | Auth-protected profile editor, verified membership role display, and admin facility management |

---

## Backend API Surface

| Endpoint | Method | Responsibility |
| --- | --- | --- |
| `/api/health` | `GET` | Reports integration readiness (`supabasePublicConfigured`, `geminiConfigured`, `geminiModel`, `demoModeEnabled`, `missingForPhase1`) without leaking secrets |
| `/api/auth/login` | `POST` | Zod-validated Supabase email/password sign-in setting HTTP auth cookies |
| `/api/auth/signup` | `POST` | Zod-validated user registration with display name metadata |
| `/api/auth/logout` | `POST` | Signs out current Supabase session |
| `/api/auth/demo` | `POST` | Disabled (`403`) unless `DEMO_MODE_ENABLED=true`; signs in via real Supabase Auth credentials |
| `/api/workspace/select` | `POST` | Persists `wasteos_active_org` HTTP-only cookie after verifying active membership |
| `/api/profile` | `PATCH` | Updates the authenticated user's `profiles.display_name` under RLS |
| `/api/locations` | `POST` | Creates an organization location; requires authenticated `org_admin` or `platform_admin` membership and RLS authorization |
| `/api/scan` | `POST` | Auth + org-membership + rate-limit + image-signature-validated scan calling Gemini Interactions API (`gemini-4-hydrogen` default, `store: false`), validating Zod schema & `[ymin, xmin, ymax, xmax]` boxes, and applying `evaluateWasteRules`. Never writes partial DB records on Gemini errors. |
| `/api/scan/evaluate` | `POST` | Auth + org-membership-validated deterministic re-evaluation endpoint for rinse/powers-on clarifications and bundled sample previews |
| `/api/scan/save` | `POST` | Auth + org-membership-validated persistence: uploads private scan photo to `waste-scans` under `<org_id>/<user_id>/` via RLS, re-evaluates rules server-side, inserts `items` (`current_status = 'scanned'`), and appends optional `disposed`/`flagged` `status_events` |
| `/api/scan/history` | `GET` | Lists recent org-scoped scans under RLS with short-lived (`300s`) signed Storage URLs |

---

## Phase 2 Detection & Lifecycle Pipeline

1. **Image Validation (`src/lib/image-validation.ts`):** Rejects empty buffers (`400`), uploads exceeding `5 MB` (`413`), and MIME mismatches or non-JPEG/PNG/WebP magic-byte signatures (`415`).
2. **Gemini Interactions API (`src/lib/gemini.ts`):** Calls `client.interactions.create` with configurable `GEMINI_MODEL` (default `gemini-4-hydrogen`), `store: false`, `response_format` JSON schema, `25s` timeout, and bounded `maxRetries: 1`.
3. **Detection Schema & Bounding Boxes (`src/lib/scan-schema.ts`):** Validates `[ymin, xmin, ymax, xmax]` coordinates on `0..1000`, clamps slight border overhang, rejects inverted or degenerate boxes, caps objects by `GEMINI_MAX_OBJECTS` (default `8`), and flags `uncertain` / `< 0.70` confidence detections.
4. **Deterministic Rules Engine (`src/lib/rules-engine.ts`):** Combines org-specific and baseline `waste_rules` to produce `accepted`, `rejected`, `requires_clarification`, or `manual_review_needed`, preserving campus vs. apartment industrial composting, contamination rinse gates, and lithium/e-waste safety routing.
5. **Private Storage & Item Persistence (`src/lib/scan-persistence.ts`):** Stores images in the private `waste-scans` bucket (`public = false`) scoped by `<org_id>/<user_id>/`, writes `items` at initial `scanned` state, and uses `status_events` (`scanned -> disposed | flagged`) governed by `trg_status_events_lifecycle`.
