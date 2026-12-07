import type { MarketplaceListing, RouteType, WasteCategory } from './types';

export function mapMarketplaceListingRow(row: Record<string, unknown>): MarketplaceListing {
  return {
    id: String(row.id),
    itemId: String(row.item_id),
    orgId: String(row.org_id),
    orgName: String(row.org_name ?? 'Organization'),
    orgRegion: String(row.org_region ?? ''),
    pickupLocationId: (row.pickup_location_id as string | null) ?? null,
    pickupLocationName: (row.pickup_location_name as string | null) ?? null,
    pickupBuildingCode: (row.pickup_building_code as string | null) ?? null,
    routeType: row.route_type as RouteType,
    title: String(row.title),
    description: (row.description as string | null) ?? null,
    itemCondition: String(row.item_condition ?? 'used'),
    quantity: Number(row.quantity ?? 1),
    conditionNotes: (row.condition_notes as string | null) ?? null,
    pickupWindow: (row.pickup_window as string | null) ?? null,
    status: row.status as MarketplaceListing['status'],
    isCrossOrgOpen: Boolean(row.is_cross_org_open),
    createdBy: (row.created_by as string | null) ?? null,
    claimedBy: (row.claimed_by as string | null) ?? null,
    claimedOrgId: (row.claimed_org_id as string | null) ?? null,
    materialKey: String(row.material_key ?? 'unknown'),
    finalCategory: row.final_category as WasteCategory,
    estimatedWeightKg: Number(row.estimated_weight_kg ?? 0),
    verifiedWeightKg:
      row.verified_weight_kg !== null && row.verified_weight_kg !== undefined
        ? Number(row.verified_weight_kg)
        : null,
    evidencePath: (row.evidence_path as string | null) ?? null,
    completionNotes: (row.completion_notes as string | null) ?? null,
    claimedAt: (row.claimed_at as string | null) ?? null,
    collectedAt: (row.collected_at as string | null) ?? null,
    recoveredAt: (row.recovered_at as string | null) ?? null,
    createdAt: String(row.created_at),
  };
}

export function mapRpcErrorStatus(message: string): 400 | 401 | 403 | 404 | 409 {
  const lower = message.toLowerCase();
  if (lower.includes('authentication required')) return 401;
  if (lower.includes('forbidden')) return 403;
  if (lower.includes('not found')) return 404;
  if (lower.includes('already') || lower.includes('invalid') || lower.includes('eligible')) {
    return 409;
  }
  return 400;
}
