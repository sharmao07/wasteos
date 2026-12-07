-- Private Storage Bucket, Organization-Scoped RLS Policies, and Baseline Material Rules
-- Additive-only migration (no DROP/DELETE/TRUNCATE).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'waste-scans',
  'waste-scans',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Object key convention: <org_id>/<user_id>/<filename>
-- Only active members of <org_id> can view/download private scan photos in their org.
create policy "waste_scans_select_org_member" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'waste-scans'
    and array_length(storage.foldername(name), 1) >= 2
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and private.is_org_member(((storage.foldername(name))[1])::uuid)
  );

-- Active org members can upload scans strictly under their own <org_id>/<auth.uid()>/ prefix.
create policy "waste_scans_insert_org_member" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'waste-scans'
    and array_length(storage.foldername(name), 1) >= 2
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and private.is_org_member(((storage.foldername(name))[1])::uuid)
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

-- Creators (or org admins) can remove their own scan photos if needed.
create policy "waste_scans_delete_creator_or_admin" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'waste-scans'
    and array_length(storage.foldername(name), 1) >= 2
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and private.is_org_member(((storage.foldername(name))[1])::uuid)
    and (
      (storage.foldername(name))[2] = (select auth.uid())::text
      or private.has_org_role(
        ((storage.foldername(name))[1])::uuid,
        array['org_admin'::public.member_role, 'platform_admin'::public.member_role]
      )
    )
  );

-- Additional baseline (org_id is null) waste rules for common detected streams
insert into public.waste_rules (
  org_id, material_key, material_label, disposal_category, accepted,
  reject_if_contaminated, prep_instructions, special_handling, source_name
)
select v.org_id, v.material_key, v.material_label, v.disposal_category::public.waste_category, v.accepted,
       v.reject_if_contaminated, v.prep_instructions, v.special_handling, v.source_name
from (
  values
    (null::uuid, 'aluminum_can', 'Aluminum Beverage Can', 'recyclable', true, true, 'Empty liquid and place uncrushed or lightly rinsed in blue recycling.', 'Rinsed aluminum cans have near-infinite closed-loop recovery value.', 'Universal Material Recovery Baseline'),
    (null::uuid, 'cardboard_paper', 'Corrugated Cardboard & Clean Paper', 'recyclable', true, true, 'Flatten clean cardboard boxes; tear off greasy food-soiled sections.', 'Oil-soaked cardboard triggers pulp bale rejection.', 'Universal Material Recovery Baseline'),
    (null::uuid, 'glass', 'Glass Bottle or Jar', 'recyclable', true, true, 'Empty contents, rinse lightly, and place intact in glass/mixed recycling.', 'Broken glass requires safe wrapping for general waste handling.', 'Universal Material Recovery Baseline'),
    (null::uuid, 'organic_food', 'Food Scraps & Compostable Organics', 'organic_compost', true, false, 'Place food scraps in green compost bin when facility supports organics.', 'Routed to landfill if facility lacks commercial organics collection.', 'Universal Material Recovery Baseline'),
    (null::uuid, 'textile_clothing', 'Clean Clothing & Textiles', 'reusable_donatable', true, true, 'Keep clean and dry; list via ReLoop for campus swap or textile donation.', 'Wet or oil-stained textiles cannot be donated.', 'Universal Material Recovery Baseline')
) as v(org_id, material_key, material_label, disposal_category, accepted, reject_if_contaminated, prep_instructions, special_handling, source_name)
where not exists (
  select 1 from public.waste_rules wr
  where wr.org_id is null and wr.material_key = v.material_key
);
