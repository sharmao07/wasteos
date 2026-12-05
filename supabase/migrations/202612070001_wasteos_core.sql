-- WasteOS Core Schema (Phase 1: Exact 8-Table Architecture)
-- Tables: profiles, organizations, memberships, locations, items, status_events, recovery_listings, waste_rules
-- Security: RLS on all public tables, append-only status_events, anti-self-escalation on memberships.

create extension if not exists "pgcrypto";
create schema if not exists private;

-- ============================================================
-- 1. Domain Enums
-- ============================================================

do $$ begin
  create type public.org_type as enum ('campus', 'apartment', 'office', 'operator');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.member_role as enum ('student', 'partner', 'org_admin', 'platform_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.waste_category as enum (
    'recyclable',
    'general_waste',
    'organic_compost',
    'e_waste',
    'reusable_donatable',
    'hazardous',
    'uncertain'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.item_status as enum (
    'scanned',
    'disposed',
    'listed',
    'claimed',
    'collected',
    'recovered',
    'flagged'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.listing_route_type as enum ('reuse', 'repair', 'donate', 'recycle');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.listing_status as enum ('listed', 'claimed', 'collected', 'recovered', 'unavailable');
exception when duplicate_object then null; end $$;

-- ============================================================
-- 2. Eight Core Tables
-- ============================================================

-- Table 1: profiles (maps 1:1 to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  avatar_url text,
  is_demo_account boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Table 2: organizations (campuses, apartment communities, offices, recycling operators)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  org_type public.org_type not null,
  region text not null default 'US-CA',
  industrial_composting boolean not null default false,
  strict_contamination boolean not null default true,
  is_demo_org boolean not null default false,
  created_at timestamptz not null default now()
);

-- Table 3: memberships (organization membership & roles)
create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  role public.member_role not null default 'student',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, org_id)
);
create index if not exists idx_memberships_user on public.memberships(user_id);
create index if not exists idx_memberships_org_role on public.memberships(org_id, role);

-- Table 4: locations (buildings & facility drop-off nodes)
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  building_code text not null,
  zone_notes text,
  created_at timestamptz not null default now(),
  unique (org_id, building_code)
);
create index if not exists idx_locations_org on public.locations(org_id);

-- Table 5: waste_rules (local & organization-specific disposal policies)
create table if not exists public.waste_rules (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organizations(id) on delete cascade,
  material_key text not null,
  material_label text not null,
  disposal_category public.waste_category not null,
  accepted boolean not null default true,
  reject_if_contaminated boolean not null default false,
  prep_instructions text not null,
  special_handling text,
  source_name text not null,
  source_url text,
  updated_at timestamptz not null default now()
);
create index if not exists idx_waste_rules_org_material on public.waste_rules(org_id, material_key);

-- Table 6: items (central waste & recovery item record, including scan results & recommendations)
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid references public.locations(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  image_path text,
  materials_json jsonb not null default '[]'::jsonb,
  material_key text not null default 'unknown',
  ai_raw_result jsonb not null default '{}'::jsonb,
  ai_category public.waste_category not null default 'uncertain',
  final_category public.waste_category not null default 'uncertain',
  recommendation_summary text,
  prep_steps jsonb not null default '[]'::jsonb,
  condition text not null default 'used',
  confidence numeric(4,3) not null default 0.000 check (confidence >= 0 and confidence <= 1),
  contamination_flags jsonb not null default '[]'::jsonb,
  hazards jsonb not null default '[]'::jsonb,
  box_2d jsonb,
  estimated_weight_kg numeric(8,3) not null default 0.000 check (estimated_weight_kg >= 0),
  requires_human_review boolean not null default true,
  current_status public.item_status not null default 'scanned',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_items_org_status on public.items(org_id, current_status);
create index if not exists idx_items_location on public.items(location_id);
create index if not exists idx_items_created_by on public.items(created_by);

-- Table 7: recovery_listings (ReLoop reuse, repair, donation, resale & recovery claim/collection details)
create table if not exists public.recovery_listings (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null unique references public.items(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  claimed_by uuid references public.profiles(id) on delete set null,
  pickup_location_id uuid references public.locations(id) on delete set null,
  route_type public.listing_route_type not null,
  title text not null,
  condition_notes text,
  pickup_window text,
  status public.listing_status not null default 'listed',
  claimed_at timestamptz,
  collected_at timestamptz,
  recovered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_recovery_listings_org_status on public.recovery_listings(org_id, status);
create index if not exists idx_recovery_listings_claimed_by on public.recovery_listings(claimed_by);

-- Table 8: status_events (append-only lifecycle & audit trail)
create table if not exists public.status_events (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  from_status public.item_status,
  to_status public.item_status not null,
  note text,
  weight_verified_kg numeric(8,3) check (weight_verified_kg is null or weight_verified_kg >= 0),
  evidence_path text,
  created_at timestamptz not null default now()
);
create index if not exists idx_status_events_item_time on public.status_events(item_id, created_at desc);
create index if not exists idx_status_events_org on public.status_events(org_id);

-- ============================================================
-- 3. Private Authorization & Integrity Helpers
-- ============================================================

create or replace function private.is_org_member(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.org_id = target_org_id
      and m.user_id = (select auth.uid())
      and m.is_active = true
  );
$$;

create or replace function private.has_org_role(target_org_id uuid, allowed_roles public.member_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.org_id = target_org_id
      and m.user_id = (select auth.uid())
      and m.is_active = true
      and m.role = any(allowed_roles)
  );
$$;

-- Trigger: enforce valid item lifecycle transitions & sync items.current_status
create or replace function private.validate_status_event_and_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  curr public.item_status;
  item_org uuid;
  valid boolean := false;
begin
  select i.current_status, i.org_id into curr, item_org
  from public.items i
  where i.id = new.item_id
  for update;

  if not found then
    raise exception 'Referenced item % does not exist', new.item_id;
  end if;

  if new.org_id <> item_org then
    raise exception 'Status event org_id mismatch with item org_id';
  end if;

  if new.from_status is not null and new.from_status <> curr then
    raise exception 'Stale lifecycle state: expected %, got %', curr, new.from_status;
  end if;

  new.from_status := curr;

  valid := (
    (curr = 'scanned' and new.to_status in ('disposed', 'listed', 'flagged')) or
    (curr = 'listed' and new.to_status in ('claimed', 'flagged')) or
    (curr = 'claimed' and new.to_status in ('collected', 'listed', 'flagged')) or
    (curr = 'collected' and new.to_status in ('recovered', 'flagged')) or
    (curr = 'flagged' and new.to_status in ('scanned', 'listed', 'disposed'))
  );

  if not valid then
    raise exception 'Invalid lifecycle transition: % -> %', curr, new.to_status;
  end if;

  update public.items
  set current_status = new.to_status,
      updated_at = now()
  where id = new.item_id;

  return new;
end;
$$;

drop trigger if exists trg_status_events_lifecycle on public.status_events;
create trigger trg_status_events_lifecycle
  before insert on public.status_events
  for each row execute function private.validate_status_event_and_sync();

-- Trigger: strictly forbid UPDATE or DELETE on status_events (append-only audit ledger)
create or replace function private.forbid_status_event_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'status_events is append-only and cannot be modified or deleted';
end;
$$;

drop trigger if exists trg_status_events_immutable on public.status_events;
create trigger trg_status_events_immutable
  before update or delete on public.status_events
  for each row execute function private.forbid_status_event_mutation();

-- Trigger: prevent users from promoting their own role to org_admin/platform_admin
create or replace function private.prevent_role_self_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'UPDATE' and new.role is distinct from old.role then
      if new.user_id = (select auth.uid()) then
        raise exception 'Users cannot modify their own organization role';
      end if;
      if not private.has_org_role(new.org_id, array['org_admin'::public.member_role, 'platform_admin'::public.member_role]) then
        raise exception 'Only organization admins can assign roles';
      end if;
      if new.role = 'platform_admin' then
        raise exception 'platform_admin role cannot be assigned via workspace API';
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_memberships_role_guard on public.memberships;
create trigger trg_memberships_role_guard
  before update on public.memberships
  for each row execute function private.prevent_role_self_escalation();

-- Trigger: auto-create profile when an auth.users record is created
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, is_demo_account)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, 'member'), '@', 1)),
    coalesce((new.raw_app_meta_data ->> 'is_demo_account')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- Computed Impact View (security_invoker = true so caller RLS applies!)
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
group by i.org_id;

-- ============================================================
-- 4. Row Level Security (RLS) Policies
-- ============================================================

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.locations enable row level security;
alter table public.waste_rules enable row level security;
alter table public.items enable row level security;
alter table public.recovery_listings enable row level security;
alter table public.status_events enable row level security;

-- profiles: read own or org teammates; update own display fields only
create policy "profiles_select_self_or_teammates" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.memberships m1
      join public.memberships m2 on m1.org_id = m2.org_id
      where m1.user_id = (select auth.uid())
        and m2.user_id = profiles.id
        and m1.is_active = true
        and m2.is_active = true
    )
  );

create policy "profiles_update_self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- organizations: authenticated members can view their organizations
create policy "organizations_select_member" on public.organizations
  for select to authenticated
  using (private.is_org_member(id));

-- memberships: view own or org members (for admins); insert self ONLY as student; update only by org_admin (trigger blocks self-escalation)
create policy "memberships_select_own_or_admin" on public.memberships
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.has_org_role(org_id, array['org_admin'::public.member_role, 'platform_admin'::public.member_role])
  );

create policy "memberships_insert_student_self" on public.memberships
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and role = 'student'::public.member_role
  );

create policy "memberships_update_admin_only" on public.memberships
  for update to authenticated
  using (private.has_org_role(org_id, array['org_admin'::public.member_role, 'platform_admin'::public.member_role]))
  with check (
    private.has_org_role(org_id, array['org_admin'::public.member_role, 'platform_admin'::public.member_role])
    and role <> 'platform_admin'::public.member_role
  );

-- locations: org members read; org_admins write
create policy "locations_select_member" on public.locations
  for select to authenticated
  using (private.is_org_member(org_id));

create policy "locations_admin_manage" on public.locations
  for all to authenticated
  using (private.has_org_role(org_id, array['org_admin'::public.member_role, 'platform_admin'::public.member_role]))
  with check (private.has_org_role(org_id, array['org_admin'::public.member_role, 'platform_admin'::public.member_role]));

-- waste_rules: authenticated users read global baseline (org_id is null) or org rules; org_admins edit org rules
create policy "waste_rules_select_member_or_global" on public.waste_rules
  for select to authenticated
  using (org_id is null or private.is_org_member(org_id));

create policy "waste_rules_admin_manage" on public.waste_rules
  for all to authenticated
  using (org_id is not null and private.has_org_role(org_id, array['org_admin'::public.member_role, 'platform_admin'::public.member_role]))
  with check (org_id is not null and private.has_org_role(org_id, array['org_admin'::public.member_role, 'platform_admin'::public.member_role]));

-- items: strict organization isolation
create policy "items_select_org_member" on public.items
  for select to authenticated
  using (private.is_org_member(org_id));

create policy "items_insert_org_member" on public.items
  for insert to authenticated
  with check (
    private.is_org_member(org_id)
    and created_by = (select auth.uid())
  );

create policy "items_update_creator_or_ops" on public.items
  for update to authenticated
  using (
    private.is_org_member(org_id)
    and (
      created_by = (select auth.uid())
      or private.has_org_role(org_id, array['partner'::public.member_role, 'org_admin'::public.member_role, 'platform_admin'::public.member_role])
    )
  )
  with check (private.is_org_member(org_id));

-- recovery_listings: strict organization isolation + partner claim transitions
create policy "listings_select_org_member" on public.recovery_listings
  for select to authenticated
  using (private.is_org_member(org_id));

create policy "listings_insert_org_member" on public.recovery_listings
  for insert to authenticated
  with check (
    private.is_org_member(org_id)
    and created_by = (select auth.uid())
  );

create policy "listings_update_creator_partner_admin" on public.recovery_listings
  for update to authenticated
  using (
    private.is_org_member(org_id)
    and (
      created_by = (select auth.uid())
      or claimed_by = (select auth.uid())
      or private.has_org_role(org_id, array['partner'::public.member_role, 'org_admin'::public.member_role, 'platform_admin'::public.member_role])
    )
  )
  with check (private.is_org_member(org_id));

-- status_events: strictly append-only (SELECT + INSERT only; no UPDATE/DELETE policy + trigger guard)
create policy "status_events_select_org_member" on public.status_events
  for select to authenticated
  using (private.is_org_member(org_id));

create policy "status_events_insert_org_member" on public.status_events
  for insert to authenticated
  with check (
    private.is_org_member(org_id)
    and actor_id = (select auth.uid())
    and (
      to_status <> 'recovered'::public.item_status
      or private.has_org_role(org_id, array['partner'::public.member_role, 'org_admin'::public.member_role, 'platform_admin'::public.member_role])
    )
  );
