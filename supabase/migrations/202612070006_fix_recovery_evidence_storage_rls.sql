-- Allow cross-org assigned claimants (claimed_by = auth.uid()) to upload & read
-- recovery evidence in private bucket 'recovery-evidence' without weakening recovery_listings RLS.

create or replace function private.can_view_recovery_evidence(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.recovery_listings rl
    where rl.id = p_listing_id
      and (
        private.is_org_member(rl.org_id)
        or rl.claimed_by = (select auth.uid())
      )
  );
$$;

create or replace function private.can_upload_recovery_evidence(p_listing_id uuid, p_folder_user_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_folder_user_id = (select auth.uid())::text
    and exists (
      select 1 from public.recovery_listings rl
      where rl.id = p_listing_id
        and rl.status in ('claimed'::public.listing_status, 'collected'::public.listing_status)
        and (
          rl.claimed_by = (select auth.uid())
          or private.has_org_role(
            rl.org_id,
            array['partner'::public.member_role, 'org_admin'::public.member_role, 'platform_admin'::public.member_role]
          )
        )
    );
$$;

alter policy "recovery_evidence_select_authorized" on storage.objects
  using (
    bucket_id = 'recovery-evidence'
    and array_length(storage.foldername(name), 1) >= 2
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and private.can_view_recovery_evidence(((storage.foldername(name))[1])::uuid)
  );

alter policy "recovery_evidence_insert_authorized" on storage.objects
  with check (
    bucket_id = 'recovery-evidence'
    and array_length(storage.foldername(name), 1) >= 2
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and private.can_upload_recovery_evidence(
      ((storage.foldername(name))[1])::uuid,
      (storage.foldername(name))[2]
    )
  );
