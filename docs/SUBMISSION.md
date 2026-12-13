# WasteOS — Hackathon Submission & Demo Walkthrough

## Tagline
**AI waste intelligence, deterministic local disposal rules, and verified circular recovery on one auditable ledger.**

---

## Problem
Recycling and reuse fail at the point of disposal because people do not know what their specific building or municipality accepts—especially for tricky items like PLA bioplastics, lithium-ion electronics, or grease-contaminated packaging. Meanwhile, facility operators lack trustworthy, item-level recovery data without expensive IoT bin hardware.

## Solution
**WasteOS** is a software-only waste intelligence, circular recovery, and facility operations platform:
1. **AI Vision + Deterministic Rules Separation (`/scan` & `/demo`):** Gemini Vision (`gemini-3.5-flash-lite`) identifies visible objects, materials, contamination flags, and normalized `[ymin, xmin, ymax, xmax]` bounding boxes. A deterministic TypeScript rules engine (`evaluateWasteRules`) then applies the user's organization-specific `waste_rules`—AI never invents facility policy. Public visitors can explore the full experience without signing up on `/demo`.
2. **ReLoop Recovery Marketplace (`/reloop`):** Recoverable items move through an enforced state machine (`scanned -> listed -> claimed -> collected -> recovered`) backed by atomic PostgreSQL `SECURITY DEFINER` RPCs. Only verified recovery events with uploaded evidence (photo/PDF) and positive verified kilograms count toward environmental impact.
3. **Waste Operations Console (`/ops`):** Facility managers monitor material/category breakdowns, contamination rates, collection pipelines, location performance, UTC date-filtered CSV audit exports, and role-based administration—with demo/test records (`is_test_record = true`) strictly excluded from real impact metrics.

---

## Demo Video Script & Walkthrough (~2 minutes)

### Scene 1: Workspace & Auth (`/login`, `/dashboard`) — 0:00–0:20
- Show organization-isolated workspace switcher and role badge (`Student / Resident`, `Recovery Partner`, `Org Admin`).
- Highlight that all queries run under `@supabase/ssr` cookie sessions and PostgreSQL RLS.

### Scene 2: AI Waste Scanner (`/scan`) — 0:20–0:55
- Upload `public/samples/sample-campus-multi.jpg`.
- Point out interactive bounding-box overlays highlighting each detected object (`PLA cup`, `aluminum can`, etc.), confidence score, and facility-specific rule citation.
- Upload `public/samples/sample-ewaste-desk.jpg` to show lithium-ion e-waste detection and interactive clarification prompt (`"Does this electronic device still power on?"`).
- Save scanned item to private `waste-scans` Storage bucket and `items` ledger.

### Scene 3: ReLoop Circular Recovery (`/reloop`) — 0:55–1:30
- Route the scanned item to ReLoop (`scanned -> listed`).
- Switch to a Recovery Partner session: claim the listing (`listed -> claimed`), mark collected (`claimed -> collected`), and submit verified recovery (`collected -> recovered`) with an evidence receipt and verified weight (`kg`).

### Scene 4: Waste Operations & Audit Export (`/ops`) — 1:30–2:00
- Open `/ops` to show the updated verified diverted kilograms (`v_org_impact_summary`), material/route breakdowns, contamination flags, and location table.
- Apply a UTC date filter and download the CSV audit report.
- Briefly show the Administration tab (facility rules & member roles, restricted to `org_admin`).
