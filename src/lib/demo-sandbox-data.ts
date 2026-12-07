import type { OpsItemInput, OpsListingInput } from './ops-analytics';
import type { FacilityLocation, ListingStatus, Organization, RouteType, WasteCategory } from './types';

export const DEMO_SANDBOX_ORG: Organization = {
  id: 'demo-sandbox-willowbrook',
  slug: 'willowbrook-demo-sandbox',
  name: 'Willowbrook Campus (Demo Sandbox)',
  orgType: 'campus',
  region: 'Global',
  industrialComposting: true,
  strictContamination: true,
  isDemoOrg: true,
};

export const DEMO_SANDBOX_LOCATIONS: FacilityLocation[] = [
  {
    id: 'demo-loc-union',
    orgId: DEMO_SANDBOX_ORG.id,
    name: 'Student Union Atrium',
    buildingCode: 'SU-01',
    zoneNotes: 'Main multi-stream sorting station',
  },
  {
    id: 'demo-loc-eng',
    orgId: DEMO_SANDBOX_ORG.id,
    name: 'Engineering Maker Lab',
    buildingCode: 'ENG-2',
    zoneNotes: 'E-waste and battery drop-off desk',
  },
  {
    id: 'demo-loc-cafe',
    orgId: DEMO_SANDBOX_ORG.id,
    name: 'Commons Dining Hall',
    buildingCode: 'CDH-1',
    zoneNotes: 'Organics & rinsed packaging return',
  },
];

export interface DemoReloopListing {
  id: string;
  itemId: string;
  title: string;
  materialKey: string;
  category: WasteCategory;
  routeType: RouteType;
  status: ListingStatus;
  locationName: string;
  estimatedWeightKg: number;
  verifiedWeightKg: number | null;
  pickupWindow: string;
  createdAt: string;
}

export const INITIAL_DEMO_RELOOP_LISTINGS: DemoReloopListing[] = [
  {
    id: 'demo-list-1',
    itemId: 'demo-item-1',
    title: 'Dell Latitude 5420 Laptop (Needs SSD)',
    materialKey: 'lithium_electronics',
    category: 'e_waste',
    routeType: 'repair',
    status: 'listed',
    locationName: 'Engineering Maker Lab (ENG-2)',
    estimatedWeightKg: 1.6,
    verifiedWeightKg: null,
    pickupWindow: 'Mon–Fri 10:00–16:00',
    createdAt: '2026-12-06T09:30:00.000Z',
  },
  {
    id: 'demo-list-2',
    itemId: 'demo-item-2',
    title: 'Solid Oak Study Desk (4 Units)',
    materialKey: 'furniture_wood',
    category: 'reusable_donatable',
    routeType: 'reuse',
    status: 'claimed',
    locationName: 'Student Union Atrium (SU-01)',
    estimatedWeightKg: 18.5,
    verifiedWeightKg: null,
    pickupWindow: 'Tue / Thu 13:00–17:00',
    createdAt: '2026-12-06T12:15:00.000Z',
  },
  {
    id: 'demo-list-3',
    itemId: 'demo-item-3',
    title: 'Sorted Clear PET Bottle Bale',
    materialKey: 'pet_plastic',
    category: 'recyclable',
    routeType: 'recycle',
    status: 'recovered',
    locationName: 'Commons Dining Hall (CDH-1)',
    estimatedWeightKg: 6.2,
    verifiedWeightKg: 6.4,
    pickupWindow: 'Completed',
    createdAt: '2026-12-05T15:00:00.000Z',
  },
  {
    id: 'demo-list-4',
    itemId: 'demo-item-4',
    title: 'Flattened Corrugated Shipping Cartons',
    materialKey: 'cardboard_paper',
    category: 'recyclable',
    routeType: 'recycle',
    status: 'collected',
    locationName: 'Student Union Atrium (SU-01)',
    estimatedWeightKg: 9.0,
    verifiedWeightKg: null,
    pickupWindow: 'In transit to MRF',
    createdAt: '2026-12-07T08:45:00.000Z',
  },
];

export const INITIAL_DEMO_OPS_ITEMS: OpsItemInput[] = [
  {
    id: 'demo-item-1',
    title: 'Dell Latitude 5420 Laptop',
    materialKey: 'lithium_electronics',
    finalCategory: 'e_waste',
    currentStatus: 'listed',
    contaminationFlags: [],
    estimatedWeightKg: 1.6,
    verifiedWeightKg: null,
    locationId: 'demo-loc-eng',
    locationName: 'Engineering Maker Lab (ENG-2)',
    isTestRecord: false,
    createdAt: '2026-12-06T09:30:00.000Z',
  },
  {
    id: 'demo-item-2',
    title: 'Solid Oak Study Desk',
    materialKey: 'furniture_wood',
    finalCategory: 'reusable_donatable',
    currentStatus: 'claimed',
    contaminationFlags: [],
    estimatedWeightKg: 18.5,
    verifiedWeightKg: null,
    locationId: 'demo-loc-union',
    locationName: 'Student Union Atrium (SU-01)',
    isTestRecord: false,
    createdAt: '2026-12-06T12:15:00.000Z',
  },
  {
    id: 'demo-item-3',
    title: 'Sorted Clear PET Bottle Bale',
    materialKey: 'pet_plastic',
    finalCategory: 'recyclable',
    currentStatus: 'recovered',
    contaminationFlags: [],
    estimatedWeightKg: 6.2,
    verifiedWeightKg: 6.4,
    locationId: 'demo-loc-cafe',
    locationName: 'Commons Dining Hall (CDH-1)',
    isTestRecord: false,
    createdAt: '2026-12-05T15:00:00.000Z',
  },
  {
    id: 'demo-item-4',
    title: 'Flattened Corrugated Cartons',
    materialKey: 'cardboard_paper',
    finalCategory: 'recyclable',
    currentStatus: 'collected',
    contaminationFlags: [],
    estimatedWeightKg: 9.0,
    verifiedWeightKg: null,
    locationId: 'demo-loc-union',
    locationName: 'Student Union Atrium (SU-01)',
    isTestRecord: false,
    createdAt: '2026-12-07T08:45:00.000Z',
  },
  {
    id: 'demo-item-5',
    title: 'Greasy Takeout Clamshell',
    materialKey: 'pla_bioplastic',
    finalCategory: 'general_waste',
    currentStatus: 'disposed',
    contaminationFlags: ['grease_residue', 'food_residue'],
    estimatedWeightKg: 0.18,
    verifiedWeightKg: null,
    locationId: 'demo-loc-cafe',
    locationName: 'Commons Dining Hall (CDH-1)',
    isTestRecord: false,
    createdAt: '2026-12-07T10:20:00.000Z',
  },
  {
    id: 'demo-item-6',
    title: 'Aluminum Beverage Cans (Bin #3)',
    materialKey: 'aluminum_can',
    finalCategory: 'recyclable',
    currentStatus: 'recovered',
    contaminationFlags: [],
    estimatedWeightKg: 2.1,
    verifiedWeightKg: 2.3,
    locationId: 'demo-loc-union',
    locationName: 'Student Union Atrium (SU-01)',
    isTestRecord: false,
    createdAt: '2026-12-07T11:05:00.000Z',
  },
];

export function toDemoOpsListings(listings: DemoReloopListing[]): OpsListingInput[] {
  return listings.map((l) => ({
    id: l.id,
    itemId: l.itemId,
    title: l.title,
    routeType: l.routeType,
    status: l.status,
    verifiedWeightKg: l.verifiedWeightKg,
    isTestRecord: false,
    createdAt: l.createdAt,
  }));
}
