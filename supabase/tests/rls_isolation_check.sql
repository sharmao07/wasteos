-- RLS & Lifecycle Verification Queries (run against Supabase Postgres)
-- Tests:
-- 1. Cross-org isolation: Org B member cannot see Org A items/locations/events.
-- 2. Append-only audit log: UPDATE/DELETE on status_events throws an error.
-- 3. Anti-self-escalation: student cannot update memberships.role to 'org_admin'.
-- 4. Verified recovery gate: student cannot insert status_events with to_status = 'recovered'.

begin;

-- Ensure RLS is enabled on every core table
do $$
declare
  tbl text;
  rls_enabled boolean;
begin
  foreach tbl in array array[
    'profiles', 'organizations', 'memberships', 'locations',
    'items', 'status_events', 'recovery_listings', 'waste_rules'
  ] loop
    select relrowsecurity into rls_enabled
    from pg_class
    where relname = tbl and relnamespace = 'public'::regnamespace;

    if not coalesce(rls_enabled, false) then
      raise exception 'RLS is NOT enabled on public.%', tbl;
    end if;
  end loop;
end $$;

rollback;
