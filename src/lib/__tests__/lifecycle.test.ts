import { describe, expect, it } from 'vitest';
import {
  canModifyMembershipRole,
  canRoleTransition,
  computeImpactSummary,
  isValidTransition,
} from '@/lib/lifecycle';
import type { WasteItemRecord } from '@/lib/types';

function makeItem(overrides: Partial<WasteItemRecord>): WasteItemRecord {
  return {
    id: 'item-1',
    orgId: 'org-1',
    locationId: 'loc-1',
    locationName: 'Engineering Commons',
    title: 'Sample Item',
    materials: ['aluminum'],
    finalCategory: 'recyclable',
    condition: 'clean',
    confidence: 0.92,
    contaminationFlags: [],
    hazards: [],
    estimatedWeightKg: 0.4,
    currentStatus: 'scanned',
    createdAt: '2026-12-07T00:00:00Z',
    events: [],
    ...overrides,
  };
}

describe('lifecycle state machine and RBAC', () => {
  it('enforces valid lifecycle transitions only', () => {
    expect(isValidTransition('scanned', 'listed')).toBe(true);
    expect(isValidTransition('listed', 'claimed')).toBe(true);
    expect(isValidTransition('claimed', 'collected')).toBe(true);
    expect(isValidTransition('collected', 'recovered')).toBe(true);

    expect(isValidTransition('scanned', 'recovered')).toBe(false);
    expect(isValidTransition('listed', 'recovered')).toBe(false);
    expect(isValidTransition('recovered', 'listed')).toBe(false);
    expect(isValidTransition('disposed', 'recovered')).toBe(false);
  });

  it('prevents students from verifying final recovery completion', () => {
    const studentTry = canRoleTransition('collected', 'recovered', 'student');
    expect(studentTry.allowed).toBe(false);

    const partnerTry = canRoleTransition('collected', 'recovered', 'partner');
    expect(partnerTry.allowed).toBe(true);

    const adminTry = canRoleTransition('collected', 'recovered', 'org_admin');
    expect(adminTry.allowed).toBe(true);
  });

  it('blocks self-role escalation and non-admin role modifications', () => {
    expect(canModifyMembershipRole('u1', 'u1', 'org_admin', 'org_admin').allowed).toBe(false);
    expect(canModifyMembershipRole('u1', 'u1', 'student', 'org_admin').allowed).toBe(false);
    expect(canModifyMembershipRole('u1', 'u2', 'student', 'partner').allowed).toBe(false);
    expect(canModifyMembershipRole('u1', 'u2', 'org_admin', 'platform_admin').allowed).toBe(false);
    expect(canModifyMembershipRole('u1', 'u2', 'org_admin', 'partner').allowed).toBe(true);
  });

  it('counts only items backed by a verified recovered event toward recovered metrics', () => {
    const items: WasteItemRecord[] = [
      makeItem({
        id: 'listed-not-recovered',
        currentStatus: 'listed',
        estimatedWeightKg: 3.0,
      }),
      makeItem({
        id: 'recovered-without-weight-event',
        currentStatus: 'recovered',
        estimatedWeightKg: 2.0,
        events: [],
      }),
      makeItem({
        id: 'verified-recovered',
        currentStatus: 'recovered',
        estimatedWeightKg: 1.5,
        events: [
          {
            id: 'ev-1',
            itemId: 'verified-recovered',
            orgId: 'org-1',
            actorId: 'partner-1',
            actorName: 'Recovery Partner',
            fromStatus: 'collected',
            toStatus: 'recovered',
            note: 'Weighed on scale',
            weightVerifiedKg: 1.45,
            createdAt: '2026-12-07T02:00:00Z',
          },
        ],
      }),
      makeItem({
        id: 'contaminated-scan',
        currentStatus: 'flagged',
        contaminationFlags: ['food_grease'],
      }),
    ];

    const summary = computeImpactSummary(items);
    expect(summary.itemsScanned).toBe(4);
    expect(summary.reloopRouted).toBe(3);
    expect(summary.verifiedRecoveredCount).toBe(1);
    expect(summary.verifiedDivertedKg).toBe(1.45);
    expect(summary.contaminatedItems).toBe(1);
  });
});
