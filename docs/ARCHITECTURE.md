# WasteOS Architecture

## Design Principles

1. **100% Software Product:** No physical bin hardware, actuators, or separate Python/FastAPI backend. All backend logic runs inside Next.js Route Handlers and Server Components backed by Supabase.
2. **Single Item Ledger:** AI Waste Intelligence (`/scan`), ReLoop Recovery (`/reloop`), and Waste Operations (`/ops`) share the same `items`, `recovery_listings`, and append-only `status_events` records.
3. **Deterministic Policy Decisions:** Gemini Vision (Phase 2) outputs structured material observations (`DetectedWasteItem`), while local disposal routing (`evaluateWasteRules`) is deterministic TypeScript backed by organization `waste_rules`.
4. **PostgreSQL RLS as Authoritative Security Boundary:** Application checks complement—but never replace—Supabase RLS policies and PostgreSQL triggers.

---

## Application Routes

| Route | Status | Purpose |
| --- | --- | --- |
| `/` | Active (Phase 0/1) | Public landing page introducing the 3 connected experiences and item lifecycle |
| `/login` | Active (Phase 1) | Supabase email/password sign-in, signup, and optional real-session demo personas |
| `/dashboard` | Active (Phase 0/1) | Workspace overview: active org details, setup readiness, and Phase 0-1 verification checklist |
| `/scan` | Phase 2 Placeholder | Planned AI Waste Scanner route (`@google/genai` + rule engine) |
| `/reloop` | Phase 3 Placeholder | Planned ReLoop recovery marketplace and partner handover workflow |
| `/ops` | Phase 4 Placeholder | Planned facility analytics, building contamination, and verified recovery reports |
| `/settings` | Active (Phase 1) | Auth-protected profile editor, verified membership role display, and admin facility management |

---

## Backend API Surface (Phase 0 & 1)

| Endpoint | Method | Responsibility |
| --- | --- | --- |
| `/api/health` | `GET` | Reports integration readiness (`supabasePublicConfigured`, `supabaseServiceConfigured`, `geminiConfigured`, `demoModeEnabled`, `missingForPhase1`) without leaking secrets |
| `/api/auth/login` | `POST` | Zod-validated Supabase email/password sign-in setting HTTP auth cookies |
| `/api/auth/signup` | `POST` | Zod-validated user registration with display name metadata |
| `/api/auth/logout` | `POST` | Signs out current Supabase session |
| `/api/auth/demo` | `POST` | Disabled (`403`) unless `DEMO_MODE_ENABLED=true`; signs in via real Supabase Auth credentials for the requested demo persona |
| `/api/workspace/select` | `POST` | Persists `wasteos_active_org` HTTP-only cookie after verifying active membership |
| `/api/profile` | `PATCH` | Updates the authenticated user's `profiles.display_name` under RLS |
| `/api/locations` | `POST` | Creates an organization location; requires authenticated `org_admin` or `platform_admin` membership and RLS authorization |

---

## Security Boundaries

- **Server-Only Credentials:** `src/lib/env.ts` rejects browser execution of `validateServerEnv()`. `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` are never prefixed with `NEXT_PUBLIC_`.
- **No Client-Side Role Spoofing:** Demo login issues real Supabase Auth sessions; there is no local cookie/header override for user role or organization ID.
- **Session Middleware Proxy:** `src/proxy.ts` refreshes Supabase SSR session cookies when configured and gracefully continues without crashing when `.env.local` is not yet provisioned.
