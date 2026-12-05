-- WasteOS Seed Data (Isolated Demo Workspaces)
-- Note: Demo user auth accounts (Student, Partner, Facility Admin) must be created via Supabase Auth
-- before inserting demo profiles/memberships referencing auth.users(id).

insert into public.organizations (id, slug, name, org_type, region, industrial_composting, strict_contamination, is_demo_org)
values
  ('11111111-1111-4111-8111-111111111101', 'state-university-demo', 'State University Campus (Demo)', 'campus', 'US-CA-Alameda', true, true, true),
  ('11111111-1111-4111-8111-111111111102', 'oakridge-apartments-demo', 'Oakridge Apartments (Demo)', 'apartment', 'US-CA-Oakland', false, true, true)
on conflict (slug) do nothing;

insert into public.locations (id, org_id, name, building_code, zone_notes)
values
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Engineering Commons', 'ENG-01', 'Ground floor e-waste locker & multi-stream station'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Student Union Cafeteria', 'SUB-02', 'Commercial compost + blue recycling dock'),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'Oakridge North Bin Room', 'OAK-N1', 'Residential single-stream cart bay')
on conflict (org_id, building_code) do nothing;

insert into public.waste_rules (org_id, material_key, material_label, disposal_category, accepted, reject_if_contaminated, prep_instructions, special_handling, source_name)
values
  ('11111111-1111-4111-8111-111111111101', 'pla_bioplastic', 'Compostable Bioplastic (PLA #7)', 'organic_compost', true, false, 'Empty liquids and place in Green Commercial Compost bins on campus.', 'Accepted only at facilities with industrial anaerobic digestion.', 'Campus Zero-Waste Guidelines 2026'),
  ('11111111-1111-4111-8111-111111111102', 'pla_bioplastic', 'Compostable Bioplastic (PLA #7)', 'general_waste', false, false, 'Place in General Waste / Landfill. Residential curbside hauler rejects PLA bioplastics.', 'Do not contaminate residential single-stream blue carts.', 'Oakridge Municipal Hauler Spec v4'),
  ('11111111-1111-4111-8111-111111111101', 'pet_plastic', 'PET #1 Clamshell / Bottle', 'recyclable', true, true, 'Rinse food residue for 5 seconds and keep cap attached before blue bin placement.', 'Greasy or unwashed food containers trigger MRF contamination rejections.', 'Alameda StopWaste Standards'),
  ('11111111-1111-4111-8111-111111111102', 'pet_plastic', 'PET #1 Clamshell / Bottle', 'recyclable', true, true, 'Rinse cleanly and drain liquid; unwashed greasy containers belong in General Waste.', 'Multi-family contamination surcharge applies above 10% residue rate.', 'Oakridge Municipal Hauler Spec v4'),
  (null, 'lithium_electronics', 'Laptops, Phones & Lithium Batteries', 'e_waste', true, false, 'Never place in trash or blue bins. Route via ReLoop for repair/reuse or deposit at certified e-waste drop-off.', 'Lithium batteries pose compactor fire hazards.', 'Universal Waste Handling Baseline')
on conflict do nothing;
