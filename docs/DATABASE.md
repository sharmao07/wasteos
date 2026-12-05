# WasteOS Database & Security Design

Migration file: [`supabase/migrations/202612070001_wasteos_core.sql`](../supabase/migrations/202612070001_wasteos_core.sql)
Seed file: [`supabase/seed.sql`](../supabase/seed.sql)
RLS verification script: [`supabase/tests/rls_isolation_check.sql`](../supabase/tests/rls_isolation_check.sql)

---

## Domain Enums

- `public.org_type`: `campus`, `apartment`, `office`, `operator`
- `public.member_role`: `student`, `partner`, `org_admin`, `platform_admin`
- `public.waste_category`: `recyclable`, `general_waste`, `organic_compost`, `e_waste`, `reusable_donatable`, `hazardous`, `uncertain`
- `public.item_status`: `scanned`, `disposed`, `listed`, `claimed`, `collected`, `recovered`, `flagged`
- `public.listing_route_type`: `reuse`, `repair`, `donate`, `recycle`
- `public.listing_status`: `listed`, `claimed`, `collected`, `recovered`, `unavailable`

---

## Core 8-Table Schema

1. `public.profiles` — 1:1 mirror of `auth.users` (`id`, `email`, `display_name`, `avatar_url`, `is_demo_account`, timestamps), auto-populated by trigger `on_auth_user_created` (`private.handle_new_auth_user()`).
2. `public.organizations` — Tenant boundary (`slug`, `name`, `org_type`, `region`, `industrial_composting`, `strict_contamination`, `is_demo_org`).
3. `public.memberships` — Links `user_id` to `org_id` with `role` (`student`, `partner`, `org_admin`, `platform_admin`) and `is_active`, unique per `(user_id, org_id)`.
4. `public.locations` — Organization buildings/drop-off points (`org_id`, `name`, `building_code`, `zone_notes`).
5. `public.waste_rules` — Disposal policy records (`org_id` nullable for baseline universal rules, `material_key`, `disposal_category`, `accepted`, `reject_if_contaminated`, `prep_instructions`, `source_name`).
6. `public.items` — Central scanned/routed waste item record (`org_id`, `location_id`, `created_by`, `title`, `materials_json`, `ai_raw_result`, `ai_category`, `final_category`, `confidence`, `contamination_flags`, `hazards`, `box_2d`, `estimated_weight_kg`, `requires_human_review`, `current_status`).
7. `public.recovery_listings` — ReLoop listing (`item_id` unique, `org_id`, `created_by`, `claimed_by`, `pickup_location_id`, `route_type`, `status`, lifecycle timestamps).
8. `public.status_events` — Append-only audit log (`item_id`, `org_id`, `actor_id`, `from_status`, `to_status`, `note`, `weight_verified_kg`, `evidence_path`).

---

## Integrity Triggers & Views

- `private.is_org_member(target_org_id)` and `private.has_org_role(target_org_id, allowed_roles)`: `SECURITY DEFINER` helpers isolated in schema `private` with `search_path = ''` and `(select auth.uid())`.
- `trg_status_events_lifecycle` (`private.validate_status_event_and_sync()`): Locks the target `items` row `FOR UPDATE`, verifies `org_id` match and valid transition (`scanned -> disposed | listed | flagged`, `listed -> claimed | flagged`, `claimed -> collected | listed | flagged`, `collected -> recovered | flagged`, `flagged -> scanned | listed | disposed`), and atomically updates `items.current_status`.
- `trg_status_events_immutable` (`private.forbid_status_event_mutation()`): Blocks all `UPDATE` and `DELETE` operations on `public.status_events`.
- `trg_memberships_role_guard` (`private.prevent_role_self_escalation()`): Blocks `authenticated` or `anon` users from changing their own `role`, blocks non-admins from changing roles, and blocks API assignment of `platform_admin`.
- `public.v_org_impact_summary`: Created `with (security_invoker = true)` so caller RLS governs aggregated impact metrics, counting only items in `recovered` status backed by verified recovery `status_events`.

---

## Row Level Security (RLS) Summary

RLS is enabled on all 8 tables:

- **`profiles`**: Read own profile or active org teammates; update own display fields only.
- **`organizations`**: Select allowed only when `private.is_org_member(id)`.
- **`memberships`**: Read own memberships (or org members for admins); self-insert restricted strictly to `role = 'student'`; updates allowed only by `org_admin`/`platform_admin` (plus trigger guard against self-escalation).
- **`locations`**: Members read; `org_admin`/`platform_admin` manage.
- **`waste_rules`**: Members read baseline (`org_id is null`) or org rules; `org_admin`/`platform_admin` manage org-specific rules.
- **`items` & `recovery_listings`**: Strict `private.is_org_member(org_id)` isolation for read/create/update with creator/partner/admin controls.
- **`status_events`**: `SELECT` and `INSERT` only for org members (`actor_id = (select auth.uid())`); inserting `to_status = 'recovered'` additionally requires `partner`, `org_admin`, or `platform_admin` role. No `UPDATE` or `DELETE` policies exist.
