-- WasteOS Phase 4: Waste Operations Test Isolation & Admin Organization Settings RLS
-- Additive-only migration (no DROP/DELETE/TRUNCATE).

alter table public.items
  add column if not exists is_test_record boolean not null default false;

-- Mark existing QA/E2E test record created by test account as test data
-- without modifying immutable status_events.
update public.items
set is_test_record = true
where id = 'b36ae182-6fdf-419c-af7c-8903c5522b5d'
   or created_by in (
     select id from public.profiles where email like '%.resend.dev' or is_demo_account = true
   );

-- Recreate impact view preserving security_invoker = true and excluding test records
create or replace view public.v_org_impact_summary
with (security_invoker = true) as
select
  i.org_id,
  count(*)::int as items_scanned,
  count(*) filter (where jsonb_array_length(i.contamination_flags) > 0)::int as contaminated_count,
  count(*) filter (where i.current_status in ('listed', 'claimed', 'collected', 'recovered'))::int as reloop_routed_count,
  count(*) filter (where i.current_status = 'recovered')::int as verified_recovered_count,
  coalesce(sum(se.weight_verified_kg), 0)::numeric(10,3) as verified_diverted_kg
from public.items i
left join lateral (
  select weight_verified_kg
  from public.status_events s
  where s.item_id = i.id and s.to_status = 'recovered'
  order by s.created_at desc
  limit 1
) se on true
where i.is_test_record = false
group by i.org_id;

-- Allow org_admins to update their own organization's facility settings under RLS
create policy "organizations_update_admin_only" on public.organizations
  for update to authenticated
  using (private.has_org_role(id, array['org_admin'::public.member_role, 'platform_admin'::public.member_role]))
  with check (private.has_org_role(id, array['org_admin'::public.member_role, 'platform_admin'::public.member_role]));
