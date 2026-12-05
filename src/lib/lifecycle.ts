import type { ItemStatus, MemberRole, WasteItemRecord } from './types';

const VALID_TRANSITIONS: Record<ItemStatus, readonly ItemStatus[]> = {
  scanned: ['disposed', 'listed', 'flagged'],
  listed: ['claimed', 'flagged'],
  claimed: ['collected', 'listed', 'flagged'],
  collected: ['recovered', 'flagged'],
  recovered: [],
  disposed: [],
  flagged: ['scanned', 'listed', 'disposed'],
};

export function isValidTransition(from: ItemStatus, to: ItemStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

export function canVerifyRecovery(role: MemberRole): boolean {
  return role === 'partner' || role === 'org_admin' || role === 'platform_admin';
}

export function canManageOrganization(role: MemberRole): boolean {
  return role === 'org_admin' || role === 'platform_admin';
}

export function canRoleTransition(
  from: ItemStatus,
  to: ItemStatus,
  role: MemberRole
): { allowed: boolean; reason?: string } {
  if (!isValidTransition(from, to)) {
    return { allowed: false, reason: `Invalid lifecycle transition: ${from} -> ${to}` };
  }

  if (to === 'recovered' && !canVerifyRecovery(role)) {
    return {
      allowed: false,
      reason: 'Only a Recovery Partner or Organization Admin can verify recovery completion.',
    };
  }

  if (to === 'claimed' && role === 'student') {
    return { allowed: true };
  }

  return { allowed: true };
}

export function canModifyMembershipRole(
  actorUserId: string,
  targetUserId: string,
  actorRole: MemberRole,
  nextRole: MemberRole
): { allowed: boolean; reason?: string } {
  if (actorUserId === targetUserId) {
    return { allowed: false, reason: 'Users cannot modify their own organization role.' };
  }
  if (!canManageOrganization(actorRole)) {
    return { allowed: false, reason: 'Only organization admins can modify member roles.' };
  }
  if (nextRole === 'platform_admin') {
    return { allowed: false, reason: 'platform_admin cannot be granted via workspace UI.' };
  }
  return { allowed: true };
}

export interface ComputedImpactSummary {
  itemsScanned: number;
  reloopRouted: number;
  verifiedRecoveredCount: number;
  verifiedDivertedKg: number;
  contaminatedItems: number;
}

/**
 * Only items backed by a verified `recovered` status event count toward verified recovery.
 */
export function computeImpactSummary(items: WasteItemRecord[]): ComputedImpactSummary {
  let verifiedRecoveredCount = 0;
  let verifiedDivertedKg = 0;
  let reloopRouted = 0;
  let contaminatedItems = 0;

  for (const item of items) {
    if (item.contaminationFlags.length > 0) contaminatedItems += 1;
    if (['listed', 'claimed', 'collected', 'recovered'].includes(item.currentStatus)) {
      reloopRouted += 1;
    }

    const verifiedEvent = [...item.events]
      .reverse()
      .find((ev) => ev.toStatus === 'recovered' && typeof ev.weightVerifiedKg === 'number');

    if (item.currentStatus === 'recovered' && verifiedEvent) {
      verifiedRecoveredCount += 1;
      verifiedDivertedKg += verifiedEvent.weightVerifiedKg ?? 0;
    }
  }

  return {
    itemsScanned: items.length,
    reloopRouted,
    verifiedRecoveredCount,
    verifiedDivertedKg: Number(verifiedDivertedKg.toFixed(3)),
    contaminatedItems,
  };
}
