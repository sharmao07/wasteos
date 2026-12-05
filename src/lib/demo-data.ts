import type { DemoPersonaSpec, FacilityLocation, Organization, WasteRule } from './types';

export const SEED_ORGANIZATIONS: Organization[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    slug: 'state-university-demo',
    name: 'State University Campus (Demo)',
    orgType: 'campus',
    region: 'US-CA-Alameda',
    industrialComposting: true,
    strictContamination: true,
    isDemoOrg: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    slug: 'oakridge-apartments-demo',
    name: 'Oakridge Apartments (Demo)',
    orgType: 'apartment',
    region: 'US-CA-Oakland',
    industrialComposting: false,
    strictContamination: true,
    isDemoOrg: true,
  },
];

export const SEED_LOCATIONS: FacilityLocation[] = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    orgId: '11111111-1111-4111-8111-111111111101',
    name: 'Engineering Commons',
    buildingCode: 'ENG-01',
    zoneNotes: 'Ground floor e-waste locker and multi-stream station',
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    orgId: '11111111-1111-4111-8111-111111111101',
    name: 'Student Union Cafeteria',
    buildingCode: 'SUB-02',
    zoneNotes: 'Commercial compost and blue recycling dock',
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    orgId: '11111111-1111-4111-8111-111111111102',
    name: 'Oakridge North Bin Room',
    buildingCode: 'OAK-N1',
    zoneNotes: 'Residential single-stream cart bay',
  },
];

export const SEED_WASTE_RULES: WasteRule[] = [
  {
    id: 'RULE-CAMPUS-PLA',
    orgId: '11111111-1111-4111-8111-111111111101',
    materialKey: 'pla_bioplastic',
    materialLabel: 'Compostable Bioplastic (PLA #7)',
    disposalCategory: 'organic_compost',
    accepted: true,
    rejectIfContaminated: false,
    prepInstructions: 'Empty liquids and place in Green Commercial Compost bins on campus.',
    specialHandling: 'Accepted only at facilities with industrial anaerobic digestion.',
    sourceName: 'Campus Zero-Waste Guidelines 2026',
    updatedAt: '2026-11-15',
  },
  {
    id: 'RULE-OAK-PLA',
    orgId: '11111111-1111-4111-8111-111111111102',
    materialKey: 'pla_bioplastic',
    materialLabel: 'Compostable Bioplastic (PLA #7)',
    disposalCategory: 'general_waste',
    accepted: false,
    rejectIfContaminated: false,
    prepInstructions: 'Place in General Waste / Landfill. Residential hauler rejects PLA bioplastics.',
    specialHandling: 'Do not contaminate residential single-stream blue carts.',
    sourceName: 'Oakridge Municipal Hauler Spec v4',
    updatedAt: '2026-11-28',
  },
  {
    id: 'RULE-CAMPUS-PET',
    orgId: '11111111-1111-4111-8111-111111111101',
    materialKey: 'pet_plastic',
    materialLabel: 'PET #1 Clamshell / Bottle',
    disposalCategory: 'recyclable',
    accepted: true,
    rejectIfContaminated: true,
    prepInstructions: 'Rinse food residue for 5 seconds and replace cap before blue bin placement.',
    specialHandling: 'Greasy or unwashed food containers trigger MRF bale rejection.',
    sourceName: 'Alameda StopWaste Standards',
    updatedAt: '2026-11-10',
  },
  {
    id: 'RULE-BASELINE-EWASTE',
    orgId: null,
    materialKey: 'lithium_electronics',
    materialLabel: 'Laptops, Phones & Lithium Batteries',
    disposalCategory: 'e_waste',
    accepted: true,
    rejectIfContaminated: false,
    prepInstructions: 'Route via ReLoop for reuse/repair or deposit at a certified e-waste drop-off.',
    specialHandling: 'Lithium batteries pose compactor fire hazards.',
    sourceName: 'Universal Waste Handling Baseline',
    updatedAt: '2026-10-01',
  },
];

export const DEMO_PERSONA_SPECS: Omit<DemoPersonaSpec, 'configured'>[] = [
  {
    key: 'student',
    label: 'Student',
    role: 'student',
    description: 'Scan items, review local rules, and submit recovery listings.',
  },
  {
    key: 'partner',
    label: 'Recovery Partner',
    role: 'partner',
    description: 'Claim available listings, log collections, and verify final recovery.',
  },
  {
    key: 'org_admin',
    label: 'Facility Admin',
    role: 'org_admin',
    description: 'Manage buildings, facility rules, member roles, and audit records.',
  },
];
