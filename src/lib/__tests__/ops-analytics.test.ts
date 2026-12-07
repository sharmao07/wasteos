import { describe, expect, it } from 'vitest';
import {
  buildOpsCsvReport,
  computeOpsAnalytics,
  filterByDateRange,
  type OpsItemInput,
  type OpsListingInput,
} from '@/lib/ops-analytics';
import type { FacilityLocation } from '@/lib/types';

const LOCATIONS: FacilityLocation[] = [
  {
    id: 'loc-1',
    orgId: 'org-1',
    name: 'North Library',
    buildingCode: 'NLIB',
    zoneNotes: '',
  },
];

const ITEMS: OpsItemInput[] = [
  {
    id: 'item-1',
    title: 'Stainless Kettle',
    materialKey: 'metal',
    finalCategory: 'reusable_donatable',
    currentStatus: 'recovered',
    contaminationFlags: [],
    estimatedWeightKg: 1.5,
    verifiedWeightKg: 1.4,
    locationId: 'loc-1',
    locationName: 'North Library (NLIB)',
    isTestRecord: false,
    createdAt: '2026-12-06T10:00:00.000Z',
  },
  {
    id: 'item-2',
    title: 'Greasy Pizza Box',
    materialKey: 'cardboard',
    finalCategory: 'general_waste',
    currentStatus: 'disposed',
    contaminationFlags: ['food_residue', 'grease'],
    estimatedWeightKg: 0.4,
    verifiedWeightKg: null,
    locationId: 'loc-1',
    locationName: 'North Library (NLIB)',
    isTestRecord: false,
    createdAt: '2026-12-07T10:00:00.000Z',
  },
  {
    id: 'item-test',
    title: 'QA Synthetic E-Waste',
    materialKey: 'e_waste',
    finalCategory: 'e_waste',
    currentStatus: 'recovered',
    contaminationFlags: [],
    estimatedWeightKg: 2.0,
    verifiedWeightKg: 99.9,
    locationId: 'loc-1',
    locationName: 'North Library (NLIB)',
    isTestRecord: true,
    createdAt: '2026-12-07T11:00:00.000Z',
  },
];

const LISTINGS: OpsListingInput[] = [
  {
    id: 'list-1',
    itemId: 'item-1',
    title: 'Stainless Kettle',
    routeType: 'reuse',
    status: 'recovered',
    verifiedWeightKg: 1.4,
    isTestRecord: false,
    createdAt: '2026-12-06T10:05:00.000Z',
  },
  {
    id: 'list-test',
    itemId: 'item-test',
    title: 'QA Synthetic E-Waste',
    routeType: 'recycle',
    status: 'recovered',
    verifiedWeightKg: 99.9,
    isTestRecord: true,
    createdAt: '2026-12-07T11:05:00.000Z',
  },
];

describe('Phase 4 Ops Analytics', () => {
  it('excludes test records from genuine impact metrics and counts verified recovery only', () => {
    const analytics = computeOpsAnalytics(ITEMS, LISTINGS, LOCATIONS);

    expect(analytics.overview.itemsScanned).toBe(2);
    expect(analytics.overview.excludedTestItems).toBe(1);
    expect(analytics.overview.verifiedRecoveredCount).toBe(1);
    expect(analytics.overview.verifiedDivertedKg).toBe(1.4);
    expect(analytics.contamination.ratePct).toBe(50);
    expect(analytics.contamination.contaminatedCount).toBe(1);
    expect(analytics.contamination.reasons).toEqual([
      { reason: 'food_residue', count: 1 },
      { reason: 'grease', count: 1 },
    ]);

    const reuseRoute = analytics.recoveryByRoute.find((r) => r.routeType === 'reuse');
    const recycleRoute = analytics.recoveryByRoute.find((r) => r.routeType === 'recycle');
    expect(reuseRoute?.verifiedKg).toBe(1.4);
    expect(recycleRoute?.verifiedKg).toBe(0);
  });

  it('filters records accurately by UTC date range', () => {
    const dec7Only = filterByDateRange(ITEMS, '2026-12-07', '2026-12-07');
    expect(dec7Only.map((i) => i.id)).toEqual(['item-2', 'item-test']);
  });

  it('exports CSV excluding test records and neutralizing formula injection', () => {
    const adversarialItem: OpsItemInput = {
      ...ITEMS[0],
      id: 'item-adv',
      title: '=CMD("calc")',
    };
    const csv = buildOpsCsvReport([adversarialItem, ITEMS[2]]);
    expect(csv).not.toContain('QA Synthetic E-Waste');
    expect(csv).toContain('"\'=CMD(""calc"")"');
  });
});
