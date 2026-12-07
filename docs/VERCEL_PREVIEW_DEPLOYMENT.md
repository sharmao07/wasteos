# WasteOS — Vercel Preview Deployment Guide

This guide prepares **WasteOS** for a **Vercel Preview** deployment backed by the development Supabase project (`wasteos-dev`, ref `hhfzpxaxhknwhfejbrrl`, region `ap-south-1`).

> [!IMPORTANT]
> Use `wasteos-dev` credentials for **Preview** only. Do **not** configure production Supabase credentials or deploy to production until Phase 4+ and production database provisioning are complete.

---

## 1. Vercel Project Settings

1. **Connect Repository:**
   - Ensure `main` (including Phase 3 commit `1137227`) is pushed to `https://github.com/sharmao07/wasteos`.
   - In the Vercel Dashboard, select **Add New → Project** and import `sharmao07/wasteos` from GitHub.
2. **Framework & Build Settings:**
   - **Framework Preset:** `Next.js`
   - **Root Directory:** `.` (repository root)
   - **Build Command:** `npm run build` (runs `next build --webpack`)
   - **Install Command:** `npm install`
   - **Output Directory:** `.next` (default)
   - **Node.js Version:** `20.x` or `22.x`
3. **Server Function Region (`bom1` — Mumbai):**
   - Configured in [`vercel.json`](../vercel.json) (`"regions": ["bom1"]`) so all Next.js Serverless Functions run in Mumbai (`bom1`), co-located with Supabase `wasteos-dev` (`ap-south-1`).
4. **Function Duration & Payload Limits:**
   - `POST /api/scan` sets `maxDuration = 60` to accommodate Gemini Interactions API vision calls (`25s` SDK timeout + 1 retry).
   - `POST /api/scan/save` and `POST /api/reloop/listings/[id]/verify` set `maxDuration = 30` for private Supabase Storage uploads + PostgreSQL RPC persistence.
   - **Upload limit note:** Vercel Serverless Functions enforce a **4.5 MB** request body ceiling (`FUNCTION_PAYLOAD_TOO_LARGE`), while Supabase Storage buckets (`waste-scans`, `recovery-evidence`) allow up to `5 MB`. Keep preview test uploads under **4.5 MB** (all bundled sample photos are `< 1 MB`).

---

## 2. Preview Environment Variables

Configure these variables in **Vercel Project → Settings → Environment Variables** scoped strictly to **Preview** (and **Development** if pulling via `vercel env pull`):

| Variable | Scope | Value / Source |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Preview | `https://hhfzpxaxhknwhfejbrrl.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Preview | Publishable key (`sb_publishable_...`) or anon key from `wasteos-dev` |
| `GEMINI_API_KEY` | Preview (Server-side only) | Google AI Studio API key (never prefix with `NEXT_PUBLIC_`) |
| `GEMINI_MODEL` | Preview | `gemini-4-hydrogen` |
| `GEMINI_MAX_OBJECTS` | Preview | `8` |
| `DEMO_MODE_ENABLED` | Preview | `false` (keep `false` unless isolated demo accounts are explicitly provisioned) |

> Do **not** set `SUPABASE_SERVICE_ROLE_KEY` for normal Preview auth/scanning; all user flows run via `@supabase/ssr` + PostgreSQL RLS.

---

## 3. Supabase Auth Redirect URLs (`wasteos-dev`)

In **Supabase Dashboard → `wasteos-dev` (`hhfzpxaxhknwhfejbrrl`) → Authentication → URL Configuration**:

- **Site URL (Preview/Dev):** `http://127.0.0.1:3000` (or your primary Vercel Preview branch URL once assigned)
- **Additional Redirect URLs:**
  - `http://127.0.0.1:3000/**`
  - `http://localhost:3000/**`
  - `https://wasteos-git-*-sharmao07s-projects.vercel.app/**` *(or the exact Vercel Preview URL generated for your branch/PR)*

> [!WARNING]
> **Production Guardrail:** Never add broad wildcards such as `https://*.vercel.app/**` to a **production** Supabase project's Redirect URLs, as any third-party Vercel deployment could become an open redirect target. In production, allowlist only your exact verified production domain(s).

---

## 4. Data Quality & Test Record Isolation

During Phase 3 live E2E verification, a test recovery record (`Campus Laptop E2E Resale`, `1.425 kg`) was verified in `state-university-demo` (`is_demo_org = true`) and permanently recorded in append-only `status_events` (`v_org_impact_summary` currently reports `verified_recovered_count = 1`, `verified_diverted_kg = 1.425`).

To isolate QA/test records from real environmental impact **without** deleting or bypassing immutable `status_events`:
1. Ensure all real customer organizations have `organizations.is_demo_org = false` and filter global reporting by `is_demo_org = false`.
2. Before production launch, add a non-destructive `is_test_record boolean not null default false` column on `public.items`, mark existing QA items `is_test_record = true`, and filter `v_org_impact_summary` by `where i.is_test_record = false`.

---

## 5. Preview Deployment Verification Checklist

After triggering a Vercel Preview deployment:

- [ ] `GET https://<preview-url>/api/health` returns `ok: true`, `supabasePublicConfigured: true`, `geminiConfigured: true`, `geminiModel: "gemini-4-hydrogen"`, and `missingForPhase1: []`.
- [ ] All routes (`/`, `/login`, `/dashboard`, `/scan`, `/reloop`, `/reloop/create`, `/settings`) return HTTP `200` with zero console errors.
- [ ] Unauthenticated requests to `/api/profile`, `/api/locations`, `/api/scan`, and `/api/reloop/listings` return `401`.
- [ ] Sign-in via `/login` persists across page reloads (verifying Next.js `proxy.ts` + `@supabase/ssr` cookies).
- [ ] Live photo scan on `/scan` detects objects, applies facility rules, saves to private `waste-scans`, and renders signed private image URLs.
- [ ] Full ReLoop lifecycle (`scanned -> listed -> claimed -> collected -> recovered`) uploads evidence to private `recovery-evidence` and updates verified impact totals.
