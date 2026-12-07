-- WasteOS Phase 3: ReLoop Recovery Marketplace
-- Additive forward migration (no DROP/DELETE/TRUNCATE).
-- Adds: 'resale' route, listing metadata & cross-org opt-in, recovery-evidence private bucket,
-- and atomic SECURITY DEFINER lifecycle RPCs.

-- 1. Support 'resale' recovery route alongside reuse, repair, donate, recycle
alter type public.listing_route_type add value if not exists 'resale';

-- 2. Extend recovery_listings with description, condition, quantity, cross-org opt-in, and evidence metadata
alter table public.recovery_listings
  add column if not exists description text,
  add column if not exists item_condition text not null default 'used',
  add column if not exists quantity integer not null default 1 check (quantity >= 1 and quantity <= 1000),
  add column if not exists is_cross_org_open boolean not null default false,
  add column if not exists claimed_org_id uuid references public.organizations(id) on delete set null,
  add column if not exists verified_weight_kg numeric(8,3) check (verified_weight_kg is null or verified_weight_kg > 0),
  add column if not exists evidence_path text,
  add column if not exists completion_notes text;

create index if not exists idx_recovery_listings_cross_org_open
  on public.recovery_listings(is_cross_org_open, status)
  where is_cross_org_open = true;

-- 3. Private Storage bucket for verified recovery evidence
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recovery-evidence',
  'recovery-evidence',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

-- Object key convention: <listing_id>/<user_id>/<filename>
create policy "recovery_evidence_select_authorized" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'recovery-evidence'
    and array_length(storage.foldername(name), 1) >= 2
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and exists (
      select 1 from public.recovery_listings rl
      where rl.id = ((storage.foldername(name))[1])::uuid
        and (
          private.is_org_member(rl.org_id)
          or rl.claimed_by = (select auth.uid())
        )
    )
  );

create policy "recovery_evidence_insert_authorized" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'recovery-evidence'
    and array_length(storage.foldername(name), 1) >= 2
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and exists (
      select 1 from public.recovery_listings rl
      where rl.id = ((storage.foldername(name))[1])::uuid
        and rl.status in ('claimed'::public.listing_status, 'collected'::public.listing_status)
        and (
          rl.claimed_by = (select auth.uid())
          or private.has_org_role(
            rl.org_id,
            array['partner'::public.member_role, 'org_admin'::public.member_role, 'platform_admin'::public.member_role]
          )
        )
    )
  );

-- 4. Narrowly scoped cross-org marketplace discovery RPC (never leaks PII or private pickup notes pre-claim)
create or replace function public.list_marketplace_listings()
returns table (
  id uuid,
  item_id uuid,
  org_id uuid,
  org_name text,
  org_region text,
  pickup_location_id uuid,
  pickup_location_name text,
  pickup_building_code text,
  route_type public.listing_route_type,
  title text,
  description text,
  item_condition text,
  quantity integer,
  condition_notes text,
  pickup_window text,
  status public.listing_status,
  is_cross_org_open boolean,
  created_by uuid,
  claimed_by uuid,
  claimed_org_id uuid,
  material_key text,
  final_category public.waste_category,
  estimated_weight_kg numeric,
  verified_weight_kg numeric,
  evidence_path text,
  completion_notes text,
  claimed_at timestamptz,
  collected_at timestamptz,
  recovered_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    rl.id,
    rl.item_id,
    rl.org_id,
    o.name as org_name,
    o.region as org_region,
    case
      when private.is_org_member(rl.org_id) or rl.claimed_by = (select auth.uid())
      then rl.pickup_location_id
      else null
    end as pickup_location_id,
    case
      when private.is_org_member(rl.org_id) or rl.claimed_by = (select auth.uid())
      then loc.name
      else null
    end as pickup_location_name,
    case
      when private.is_org_member(rl.org_id) or rl.claimed_by = (select auth.uid())
      then loc.building_code
      else null
    end as pickup_building_code,
    rl.route_type,
    rl.title,
    rl.description,
    rl.item_condition,
    rl.quantity,
    rl.condition_notes,
    case
      when private.is_org_member(rl.org_id) or rl.claimed_by = (select auth.uid())
      then rl.pickup_window
      else null
    end as pickup_window,
    rl.status,
    rl.is_cross_org_open,
    case
      when private.is_org_member(rl.org_id) or rl.claimed_by = (select auth.uid())
      then rl.created_by
      else null
    end as created_by,
    rl.claimed_by,
    rl.claimed_org_id,
    i.material_key,
    i.final_category,
    i.estimated_weight_kg,
    rl.verified_weight_kg,
    case
      when private.is_org_member(rl.org_id) or rl.claimed_by = (select auth.uid())
      then rl.evidence_path
      else null
    end as evidence_path,
    rl.completion_notes,
    rl.claimed_at,
    rl.collected_at,
    rl.recovered_at,
    rl.created_at
  from public.recovery_listings rl
  join public.items i on i.id = rl.item_id
  join public.organizations o on o.id = rl.org_id
  left join public.locations loc on loc.id = rl.pickup_location_id
  where (select auth.uid()) is not null
    and (
      private.is_org_member(rl.org_id)
      or rl.claimed_by = (select auth.uid())
      or (
        rl.is_cross_org_open = true
        and rl.status = 'listed'::public.listing_status
        and exists (
          select 1 from public.memberships m
          where m.user_id = (select auth.uid())
            and m.is_active = true
            and m.role in ('partner'::public.member_role, 'org_admin'::public.member_role, 'platform_admin'::public.member_role)
        )
      )
    )
  order by rl.created_at desc;
$$;

-- 5. Atomic RPC: Create recovery listing from eligible scanned item
create or replace function public.create_recovery_listing(
  p_item_id uuid,
  p_route_type public.listing_route_type,
  p_title text,
  p_description text default null,
  p_item_condition text default 'used',
  p_quantity integer default 1,
  p_pickup_location_id uuid default null,
  p_pickup_window text default null,
  p_is_cross_org_open boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_item record;
  v_listing_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select i.* into v_item
  from public.items i
  where i.id = p_item_id
  for update;

  if not found then
    raise exception 'Scanned item not found';
  end if;

  if not private.is_org_member(v_item.org_id) then
    raise exception 'Forbidden: item belongs to another organization';
  end if;

  if v_item.current_status = 'flagged'::public.item_status then
    if not private.has_org_role(
      v_item.org_id,
      array['partner'::public.member_role, 'org_admin'::public.member_role, 'platform_admin'::public.member_role]
    ) then
      raise exception 'Flagged items require partner or admin review before listing';
    end if;
  elsif v_item.current_status <> 'scanned'::public.item_status then
    raise exception 'Item status (%) is not eligible for recovery listing', v_item.current_status;
  end if;

  if v_item.final_category = 'hazardous'::public.waste_category then
    raise exception 'Hazardous items cannot be listed on ReLoop';
  end if;

  if exists (select 1 from public.recovery_listings rl where rl.item_id = p_item_id) then
    raise exception 'A recovery listing already exists for this item';
  end if;

  if p_pickup_location_id is not null then
    if not exists (
      select 1 from public.locations l
      where l.id = p_pickup_location_id and l.org_id = v_item.org_id
    ) then
      raise exception 'Selected pickup location does not belong to this organization';
    end if;
  end if;

  insert into public.recovery_listings (
    item_id,
    org_id,
    created_by,
    pickup_location_id,
    route_type,
    title,
    description,
    item_condition,
    quantity,
    condition_notes,
    pickup_window,
    is_cross_org_open,
    status
  ) values (
    v_item.id,
    v_item.org_id,
    v_uid,
    coalesce(p_pickup_location_id, v_item.location_id),
    p_route_type,
    trim(p_title),
    nullif(trim(coalesce(p_description, '')), ''),
    coalesce(nullif(trim(coalesce(p_item_condition, '')), ''), v_item.condition),
    greatest(1, coalesce(p_quantity, 1)),
    v_item.recommendation_summary,
    nullif(trim(coalesce(p_pickup_window, '')), ''),
    coalesce(p_is_cross_org_open, false),
    'listed'::public.listing_status
  )
  returning id into v_listing_id;

  insert into public.status_events (
    item_id,
    org_id,
    actor_id,
    from_status,
    to_status,
    note
  ) values (
    v_item.id,
    v_item.org_id,
    v_uid,
    v_item.current_status,
    'listed'::public.item_status,
    'Listed on ReLoop (' || p_route_type::text || '): ' || trim(p_title)
  );

  return v_listing_id;
end;
$$;

-- 6. Atomic RPC: Claim recovery listing (prevents concurrent competing claims)
create or replace function public.claim_recovery_listing(
  p_listing_id uuid,
  p_claimer_org_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_listing record;
  v_claim_org uuid;
  v_authorized boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select rl.* into v_listing
  from public.recovery_listings rl
  where rl.id = p_listing_id
  for update;

  if not found then
    raise exception 'Recovery listing not found';
  end if;

  if v_listing.status <> 'listed'::public.listing_status or v_listing.claimed_by is not null then
    raise exception 'Listing has already been claimed or is no longer available';
  end if;

  if private.has_org_role(
    v_listing.org_id,
    array['partner'::public.member_role, 'org_admin'::public.member_role, 'platform_admin'::public.member_role]
  ) then
    v_authorized := true;
    v_claim_org := v_listing.org_id;
  elsif v_listing.is_cross_org_open then
    select m.org_id into v_claim_org
    from public.memberships m
    where m.user_id = v_uid
      and m.is_active = true
      and m.role in ('partner'::public.member_role, 'org_admin'::public.member_role, 'platform_admin'::public.member_role)
      and (p_claimer_org_id is null or m.org_id = p_claimer_org_id)
    order by m.created_at asc
    limit 1;

    if v_claim_org is not null then
      v_authorized := true;
    end if;
  end if;

  if not v_authorized then
    raise exception 'Forbidden: only authorized recovery partners can claim this listing';
  end if;

  update public.recovery_listings
  set status = 'claimed'::public.listing_status,
      claimed_by = v_uid,
      claimed_org_id = v_claim_org,
      claimed_at = now(),
      updated_at = now()
  where id = v_listing.id;

  insert into public.status_events (
    item_id,
    org_id,
    actor_id,
    from_status,
    to_status,
    note
  ) values (
    v_listing.item_id,
    v_listing.org_id,
    v_uid,
    'listed'::public.item_status,
    'claimed'::public.item_status,
    'Claimed by authorized recovery partner'
  );
end;
$$;

-- 7. Atomic RPC: Mark claimed listing as collected (only assigned claimant or owning org_admin)
create or replace function public.mark_listing_collected(
  p_listing_id uuid,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_listing record;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select rl.* into v_listing
  from public.recovery_listings rl
  where rl.id = p_listing_id
  for update;

  if not found then
    raise exception 'Recovery listing not found';
  end if;

  if v_listing.status <> 'claimed'::public.listing_status then
    raise exception 'Invalid collection transition from status %', v_listing.status;
  end if;

  if not (
    v_listing.claimed_by = v_uid
    or private.has_org_role(
      v_listing.org_id,
      array['org_admin'::public.member_role, 'platform_admin'::public.member_role]
    )
  ) then
    raise exception 'Forbidden: only the assigned partner or organization admin can mark collection';
  end if;

  update public.recovery_listings
  set status = 'collected'::public.listing_status,
      collected_at = now(),
      updated_at = now()
  where id = v_listing.id;

  insert into public.status_events (
    item_id,
    org_id,
    actor_id,
    from_status,
    to_status,
    note
  ) values (
    v_listing.item_id,
    v_listing.org_id,
    v_uid,
    'claimed'::public.item_status,
    'collected'::public.item_status,
    coalesce(nullif(trim(coalesce(p_note, '')), ''), 'Marked collected for recovery verification')
  );
end;
$$;

-- 8. Atomic RPC: Verify recovery with actual kg weight & evidence path (only assigned claimant or owning org_admin)
create or replace function public.verify_listing_recovery(
  p_listing_id uuid,
  p_weight_verified_kg numeric,
  p_evidence_path text,
  p_completion_notes text default null,
  p_route_type public.listing_route_type default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_listing record;
  v_final_route public.listing_route_type;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_weight_verified_kg is null or p_weight_verified_kg <= 0 then
    raise exception 'Verified recovered weight must be greater than 0 kg';
  end if;

  if p_evidence_path is null or length(trim(p_evidence_path)) < 5 then
    raise exception 'Recovery evidence file is required for verified recovery';
  end if;

  select rl.* into v_listing
  from public.recovery_listings rl
  where rl.id = p_listing_id
  for update;

  if not found then
    raise exception 'Recovery listing not found';
  end if;

  if v_listing.status <> 'collected'::public.listing_status then
    raise exception 'Listing must be collected before verifying recovery (current: %)', v_listing.status;
  end if;

  if not (
    v_listing.claimed_by = v_uid
    or private.has_org_role(
      v_listing.org_id,
      array['org_admin'::public.member_role, 'platform_admin'::public.member_role]
    )
  ) then
    raise exception 'Forbidden: only the assigned partner or organization admin can verify recovery';
  end if;

  v_final_route := coalesce(p_route_type, v_listing.route_type);

  update public.recovery_listings
  set status = 'recovered'::public.listing_status,
      route_type = v_final_route,
      verified_weight_kg = round(p_weight_verified_kg, 3),
      evidence_path = trim(p_evidence_path),
      completion_notes = nullif(trim(coalesce(p_completion_notes, '')), ''),
      recovered_at = now(),
      updated_at = now()
  where id = v_listing.id;

  insert into public.status_events (
    item_id,
    org_id,
    actor_id,
    from_status,
    to_status,
    note,
    weight_verified_kg,
    evidence_path
  ) values (
    v_listing.item_id,
    v_listing.org_id,
    v_uid,
    'collected'::public.item_status,
    'recovered'::public.item_status,
    coalesce(nullif(trim(coalesce(p_completion_notes, '')), ''), 'Verified recovery (' || v_final_route::text || ')'),
    round(p_weight_verified_kg, 3),
    trim(p_evidence_path)
  );
end;
$$;
