# WasteOS

**WasteOS is an AI powered waste intelligence and circular recovery platform that helps campuses, facilities, and organizations understand their waste and turn discarded materials into valuable resources.**

Instead of treating waste management as simply collecting and disposing of trash, WasteOS connects the entire process—from identifying materials to finding ways to recover them and measuring what actually gets recovered.

The platform brings together three connected systems:

- **AI Waste Intelligence:** Uses image recognition to identify waste materials, detect multiple objects, and provide disposal guidance based on the facility's local waste management rules.
- **ReLoop Recovery:** Gives reusable, repairable, donatable, resellable, and recyclable items another purpose by connecting them with recovery partners and tracking their journey.
- **Waste Operations:** Provides facility teams with a centralized view of waste activity, material breakdowns, contamination, collections, and verified recovery metrics.

All three systems are connected through a shared item lifecycle:

`scanned → listed → claimed → collected → recovered`

WasteOS goes beyond identifying what can be recycled. It helps track what happens next. An item is not considered recovered simply because AI recommends recycling it or someone lists it for collection. Recovery is counted only after the process is completed and supported by recorded weight and evidence.

Built for organizations that want more visibility and accountability in waste management, WasteOS combines AI-assisted identification, rule-based disposal decisions, circular recovery workflows, and operational analytics in one platform.

**The goal: make waste easier to understand, recovery easier to coordinate, and environmental impact measurable.**

---

## Current Status (Phases 0–5)

- **Application Shell & Design System:** Next.js App Router, React, TypeScript, Tailwind CSS, and `shadcn/ui` (`base-nova`) with desktop sidebar, mobile drawer, organization switcher, loading boundary, and error boundary.
- **Database Schema, Storage & RLS:** 8-table PostgreSQL schema with forward migrations `202612070001` through `202612070007`, private `waste-scans` and `recovery-evidence` Storage buckets with organization-scoped RLS policies, `security_invoker` impact view (`v_org_impact_summary`), and test-record isolation (`items.is_test_record`).
- **Supabase Auth & Workspace Isolation:** Email/password sign-in, signup, server-verified cookie sessions via `@supabase/ssr` + Next.js `proxy.ts`, profile editing (`PATCH /api/profile`), and admin-gated facility settings (`PATCH /api/ops/organization`, `PATCH /api/ops/members/[id]`, `POST /api/locations`).
- **AI Waste Intelligence (`/scan`):** Server-side `@google/genai` multi-object identification, `[ymin, xmin, ymax, xmax]` normalized (`0..1000`) bounding-box overlays, deterministic rules evaluation (`evaluateWasteRules`), clarification prompts, private Storage uploads, and lifecycle-backed scan persistence.
- **ReLoop Recovery Marketplace (`/reloop`):** Full recovery lifecycle (`scanned -> listed -> claimed -> collected -> recovered`) backed by atomic `SECURITY DEFINER` RPCs (`create_recovery_listing`, `claim_recovery_listing`, `mark_listing_collected`, `verify_listing_recovery`) requiring evidence upload and positive verified weight.
- **Waste Operations Console (`/ops`):** Overview KPIs, material/category/time analytics, contamination monitoring, collection pipeline, facility locations, UTC date filters, CSV export (with formula-injection escaping), and admin governance.
- **Evaluation & Security Hardening (Phase 5):** 30-image labelled waste dataset (`eval/dataset/manifest.json`), reproducible benchmark runner (`scripts/eval-benchmark.ts`), pre-allocation 5 MB upload guards on all file upload routes, and reliability/security regression tests.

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

Run against your Supabase Postgres instance in chronological order (`202612070001` through `202612070007`), then execute [`supabase/seed.sql`](./supabase/seed.sql) once on fresh tables.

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

## Architecture

```mermaid
flowchart LR
  U["User / Partner / Admin<br/>(Next.js 16 App Router)"] -->|"Cookie Session (@supabase/ssr)"| MW["proxy.ts & Route Handlers"]
  MW -->|"/api/scan"| GM["Gemini Vision<br/>(gemini-3.5-flash)"]
  GM -->|"Normalized JSON + Boxes"| RE["Deterministic Rules Engine<br/>(evaluateWasteRules)"]
  RE -->|"Org Rules"| DB["Supabase PostgreSQL (RLS)"]
  MW -->|"/api/reloop/*"| RPC["Atomic Lifecycle RPCs<br/>(scanned→listed→claimed→collected→recovered)"]
  RPC --> DB
  MW -->|"/api/ops/*"| VIEW["v_org_impact_summary<br/>(is_test_record = false)"]
  VIEW --> DB
  MW -->|"Signed / Private Uploads"| ST["Supabase Storage<br/>(waste-scans, recovery-evidence)"]
```

## 30-Image Evaluation Benchmark & Security Decisions

### Benchmark Harness (`scripts/eval-benchmark.ts`)
- **Dataset:** 30 labelled images in [`eval/dataset/manifest.json`](./eval/dataset/manifest.json) (3 original WasteOS sample photos in `public/samples/` + 27 CC0/CC-BY/Public Domain Wikimedia Commons images in `eval/dataset/images/`), covering PET/bioplastic, paper/cardboard, glass, aluminum/tin metal, lithium-ion e-waste, contaminated items, ambiguous wrappers/foam, and multi-object scenes. Source URLs, authors, licenses, and ground-truth labels are recorded per entry.
- **Re-run command:**
  ```bash
  node scripts/eval-benchmark.ts          # Live Gemini inference -> eval/results/benchmark-results.{json,csv}
  node scripts/eval-benchmark.ts --dry-run # Verify dataset & deterministic rules harness offline
  ```
- **Observed Live Evaluation (2026-12-07):**
  - Probed available models via `@google/genai` `models.list()`: `gemini-4-hydrogen` hit `429` free-tier quota and `gemini-2.5-flash` returned `404` for new users. `gemini-3.5-flash` succeeded on live structured JSON detection (`sample-campus-multi.jpg`, `8973 ms`, accurately detecting `pla_bioplastic` with `[167, 160, 693, 357]` at `0.95` confidence) and was promoted to `DEFAULT_GEMINI_MODEL`.
  - In the 30-image `gemini-3.5-flash` benchmark, `paper-02` completed with `100%` material and facility-rule agreement (`18458 ms`), earlier responses exposed numeric `id` strictness (fixed via `z.coerce.string()` in `src/lib/scan-schema.ts`), and the subsequent 30-image rerun hit free-tier `429_RATE_LIMIT` (`status: "blocked_live_api"` in [`eval/results/benchmark-results.json`](./eval/results/benchmark-results.json)). No synthetic 30-image aggregate accuracy numbers are claimed.

### Security Decisions & Limitations
- **Organization Isolation & RLS:** Every table and storage bucket enforces organization-scoped PostgreSQL RLS. Normal application sessions use only the anon/publishable key; `SUPABASE_SERVICE_ROLE_KEY` is never used in browser code or standard user routes.
- **Upload & Memory Protection:** `/api/scan`, `/api/scan/save`, and `/api/reloop/listings/[id]/verify` enforce `file.size <= 5 MB` (`413`) before buffering bytes into memory, followed by magic-byte signature validation (`JPEG`/`PNG`/`WebP`, plus `PDF` for recovery receipts).
- **Impact Integrity:** Only verified `recovered` events with recorded kilograms count in `v_org_impact_summary` and `/ops`, with `is_test_record = true` rows excluded. Unsupported metrics (such as CO₂ savings) are not invented.
- **Limitations:** In-memory scan rate limiting (`src/lib/rate-limit.ts`) is per serverless instance; multi-region production deployments should pair it with Redis/Upstash if strict global quotas are needed.

---

## Documentation & Sample Assets

- [Submission & Demo Script](./docs/SUBMISSION.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Database & RLS](./docs/DATABASE.md)
- [Development Plan](./docs/DEVELOPMENT_PLAN.md)
- Sample Scan Images: [Campus Multi-Item](./public/samples/sample-campus-multi.jpg), [E-Waste Desk](./public/samples/sample-ewaste-desk.jpg), [Greasy Clamshell](./public/samples/sample-greasy-clamshell.jpg)
