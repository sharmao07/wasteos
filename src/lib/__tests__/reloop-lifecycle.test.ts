import { describe, expect, it } from 'vitest';
import { computeReloopMetrics, isItemEligibleForReloop } from '@/lib/lifecycle';
import type { MarketplaceListing } from '@/lib/types';

function makeListing(overrides: Partial<MarketplaceListing>): MarketplaceListing {
  return {
    id: 'lst-1',
    itemId: 'item-1',
    orgId: 'org-1',
    orgName: 'Campus Demo',
    orgRegion: 'US-CA',
    pickupLocationId: 'loc-1',
    pickupLocationName: 'Engineering Commons',
    pickupBuildingCode: 'ENG-01',
    routeType: 'reuse',
    title: 'Sample Item',
    description: null,
    itemCondition: 'working',
    quantity: 1,
    conditionNotes: null,
    pickupWindow: null,
    status: 'listed',
    isCrossOrgOpen: false,
    createdBy: 'u1',
    claimedBy: null,
    claimedOrgId: null,
    materialKey: 'lithium_electronics',
    finalCategory: 'e_waste',
    estimatedWeightKg: 2.0,
    verifiedWeightKg: null,
    evidencePath: null,
    completionNotes: null,
    claimedAt: null,
    collectedAt: null,
    recoveredAt: null,
    createdAt: '2026-12-07T00:00:00Z',
    ...overrides,
  };
}

describe('Phase 3 ReLoop eligibility and metrics', () => {
  it('allows eligible scanned items and rejects disposed or hazardous items', () => {
    expect(isItemEligibleForReloop('scanned', 'e_waste', 'student').eligible).toBe(true);
    expect(isItemEligibleForReloop('disposed', 'recyclable', 'org_admin').eligible).toBe(false);
    expect(isItemEligibleForReloop('listed', 'e_waste', 'partner').eligible).toBe(false);
    expect(isItemEligibleForReloop('scanned', 'hazardous', 'org_admin').eligible).toBe(false);
    expect(isItemEligibleForReloop('flagged', 'e_waste', 'student').eligible).toBe(false);
    expect(isItemEligibleForReloop('flagged', 'e_waste', 'partner').eligible).toBe(true);
  });

  it('separates open/claimed/collected pipeline metrics from verified recovery kilograms', () => {
    const listings: MarketplaceListing[] = [
      makeListing({ id: 'l1', status: 'listed', routeType: 'reuse', estimatedWeightKg: 4.0 }),
      makeListing({ id: 'l2', status: 'claimed', routeType: 'repair', estimatedWeightKg: 3.0 }),
      makeListing({ id: 'l3', status: 'collected', routeType: 'donate', estimatedWeightKg: 5.0 }),
      makeListing({
        id: 'l4',
        status: 'recovered',
        routeType: 'resale',
        estimatedWeightKg: 2.0,
        verifiedWeightKg: 1.85,
      }),
      makeListing({
        id: 'l5',
        status: 'recovered',
        routeType: 'recycle',
        verifiedWeightKg: null,
      }),
    ];

    const metrics = computeReloopMetrics(listings);
    expect(metrics.totalListings).toBe(5);
    expect(metrics.openListings).toBe(1);
    expect(metrics.claimedListings).toBe(1);
    expect(metrics.collectedListings).toBe(1);
    expect(metrics.verifiedRecoveredCount).toBe(1);
    expect(metrics.verifiedDivertedKg).toBe(1.85);
    expect(metrics.routeBreakdown).toEqual({
      reuse: 1,
      repair: 1,
      donate: 1,
      resale: 1,
      recycle: 1,
    });
  });
});
