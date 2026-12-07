-- Phase 6 / Admin Setup: Idempotent, email-verified org_admin bootstrap for state-university-demo
-- Target email: ojussharma07@gmail.com
-- Target org: State University Campus (Demo) (11111111-1111-4111-8111-111111111101)
-- Never grants admin privileges before email_confirmed_at is set, and never weakens RLS.

create or replace function private.bootstrap_initial_org_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target_org_id constant uuid := '11111111-1111-4111-8111-111111111101';
begin
  if lower(coalesce(new.email, '')) <> 'ojussharma07@gmail.com' then
    return new;
  end if;

  if new.email_confirmed_at is null then
    return new;
  end if;

  if not exists (
    select 1 from public.organizations where id = v_target_org_id
  ) then
    return new;
  end if;

  -- Idempotent: skip if already active org_admin
  if exists (
    select 1
    from public.memberships
    where user_id = new.id
      and org_id = v_target_org_id
      and role = 'org_admin'
      and is_active = true
  ) then
    return new;
  end if;

  -- Ensure profile exists even if trigger ordering varies
  insert into public.profiles (id, email, display_name, is_demo_account)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, 'admin'), '@', 1)),
    false
  )
  on conflict (id) do nothing;

  insert into public.memberships (user_id, org_id, role, is_active)
  values (new.id, v_target_org_id, 'org_admin', true)
  on conflict (user_id, org_id) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_bootstrap_initial_org_admin on auth.users;
create trigger trg_bootstrap_initial_org_admin
  after insert or update of email_confirmed_at on auth.users
  for each row
  execute function private.bootstrap_initial_org_admin();
