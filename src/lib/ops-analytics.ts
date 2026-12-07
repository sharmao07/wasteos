import type {
  FacilityLocation,
  ItemStatus,
  ListingStatus,
  RouteType,
  WasteCategory,
} from './types';

export interface OpsItemInput {
  id: string;
  title: string;
  materialKey: string;
  finalCategory: WasteCategory;
  currentStatus: ItemStatus;
  contaminationFlags: string[];
  estimatedWeightKg: number;
  verifiedWeightKg: number | null;
  locationId: string | null;
  locationName: string;
  isTestRecord: boolean;
  createdAt: string;
}

export interface OpsListingInput {
  id: string;
  itemId: string;
  title: string;
  routeType: RouteType;
  status: ListingStatus;
  verifiedWeightKg: number | null;
  isTestRecord: boolean;
  createdAt: string;
}

export interface OpsDashboardAnalytics {
  overview: {
    itemsScanned: number;
    reloopRouted: number;
    pendingCount: number;
    collectedCount: number;
    verifiedRecoveredCount: number;
    verifiedDivertedKg: number;
    excludedTestItems: number;
  };
  byMaterial: Array<{ materialKey: string; count: number; verifiedKg: number }>;
  byCategory: Array<{ category: WasteCategory; count: number; verifiedKg: number }>;
  byDate: Array<{ date: string; scanned: number; verifiedRecovered: number; verifiedKg: number }>;
  contamination: {
    ratePct: number;
    contaminatedCount: number;
    reasons: Array<{ reason: string; count: number }>;
    affectedItems: Array<{
      id: string;
      title: string;
      locationName: string;
      flags: string[];
      finalCategory: WasteCategory;
      createdAt: string;
    }>;
  };
  collections: {
    openListings: number;
    claimedListings: number;
    collectedListings: number;
    recoveredListings: number;
  };
  recoveryByRoute: Array<{ routeType: RouteType; count: number; verifiedKg: number }>;
  locations: Array<{
    locationId: string;
    name: string;
    buildingCode: string;
    scannedCount: number;
    contaminatedCount: number;
    routedCount: number;
    verifiedRecoveredCount: number;
    verifiedKg: number;
  }>;
}

export function filterByDateRange<T extends { createdAt: string }>(
  records: T[],
  from?: string | null,
  to?: string | null
): T[] {
  const fromMs = from ? Date.parse(`${from}T00:00:00.000Z`) : null;
  const toMs = to ? Date.parse(`${to}T23:59:59.999Z`) : null;

  return records.filter((rec) => {
    const ts = Date.parse(rec.createdAt);
    if (Number.isNaN(ts)) return false;
    if (fromMs !== null && !Number.isNaN(fromMs) && ts < fromMs) return false;
    if (toMs !== null && !Number.isNaN(toMs) && ts > toMs) return false;
    return true;
  });
}

export function computeOpsAnalytics(
  rawItems: OpsItemInput[],
  rawListings: OpsListingInput[],
  orgLocations: FacilityLocation[]
): OpsDashboardAnalytics {
  // Never include QA/test records in genuine environmental impact metrics
  const items = rawItems.filter((i) => !i.isTestRecord);
  const excludedTestItems = rawItems.length - items.length;
  const listings = rawListings.filter((l) => !l.isTestRecord);

  let reloopRouted = 0;
  let pendingCount = 0;
  let collectedCount = 0;
  let verifiedRecoveredCount = 0;
  let verifiedDivertedKg = 0;
  let contaminatedCount = 0;

  const materialMap = new Map<string, { count: number; verifiedKg: number }>();
  const categoryMap = new Map<WasteCategory, { count: number; verifiedKg: number }>();
  const dateMap = new Map<string, { scanned: number; verifiedRecovered: number; verifiedKg: number }>();
  const reasonMap = new Map<string, number>();
  const affectedItems: OpsDashboardAnalytics['contamination']['affectedItems'] = [];

  const locStatsMap = new Map<
    string,
    {
      locationId: string;
      name: string;
      buildingCode: string;
      scannedCount: number;
      contaminatedCount: number;
      routedCount: number;
      verifiedRecoveredCount: number;
      verifiedKg: number;
    }
  >();

  for (const loc of orgLocations) {
    locStatsMap.set(loc.id, {
      locationId: loc.id,
      name: loc.name,
      buildingCode: loc.buildingCode,
      scannedCount: 0,
      contaminatedCount: 0,
      routedCount: 0,
      verifiedRecoveredCount: 0,
      verifiedKg: 0,
    });
  }

  for (const item of items) {
    const isRouted = ['listed', 'claimed', 'collected', 'recovered'].includes(item.currentStatus);
    if (isRouted) reloopRouted += 1;
    if (['listed', 'claimed'].includes(item.currentStatus)) pendingCount += 1;
    if (item.currentStatus === 'collected') collectedCount += 1;

    const isVerified =
      item.currentStatus === 'recovered' &&
      typeof item.verifiedWeightKg === 'number' &&
      item.verifiedWeightKg > 0;
    const itemVerifiedKg = isVerified ? item.verifiedWeightKg! : 0;

    if (isVerified) {
      verifiedRecoveredCount += 1;
      verifiedDivertedKg += itemVerifiedKg;
    }

    const mat = materialMap.get(item.materialKey) ?? { count: 0, verifiedKg: 0 };
    mat.count += 1;
    mat.verifiedKg = Number((mat.verifiedKg + itemVerifiedKg).toFixed(3));
    materialMap.set(item.materialKey, mat);

    const cat = categoryMap.get(item.finalCategory) ?? { count: 0, verifiedKg: 0 };
    cat.count += 1;
    cat.verifiedKg = Number((cat.verifiedKg + itemVerifiedKg).toFixed(3));
    categoryMap.set(item.finalCategory, cat);

    const dayKey = item.createdAt.slice(0, 10);
    const day = dateMap.get(dayKey) ?? { scanned: 0, verifiedRecovered: 0, verifiedKg: 0 };
    day.scanned += 1;
    if (isVerified) {
      day.verifiedRecovered += 1;
      day.verifiedKg = Number((day.verifiedKg + itemVerifiedKg).toFixed(3));
    }
    dateMap.set(dayKey, day);

    if (item.contaminationFlags.length > 0) {
      contaminatedCount += 1;
      for (const flag of item.contaminationFlags) {
        reasonMap.set(flag, (reasonMap.get(flag) ?? 0) + 1);
      }
      affectedItems.push({
        id: item.id,
        title: item.title,
        locationName: item.locationName,
        flags: item.contaminationFlags,
        finalCategory: item.finalCategory,
        createdAt: item.createdAt,
      });
    }

    if (item.locationId) {
      const locStat = locStatsMap.get(item.locationId);
      if (locStat) {
        locStat.scannedCount += 1;
        if (item.contaminationFlags.length > 0) locStat.contaminatedCount += 1;
        if (isRouted) locStat.routedCount += 1;
        if (isVerified) {
          locStat.verifiedRecoveredCount += 1;
          locStat.verifiedKg = Number((locStat.verifiedKg + itemVerifiedKg).toFixed(3));
        }
      }
    }
  }

  const routeTotals = new Map<RouteType, { count: number; verifiedKg: number }>(
    (['reuse', 'repair', 'donate', 'resale', 'recycle'] as const).map((r) => [
      r,
      { count: 0, verifiedKg: 0 },
    ])
  );

  let openListings = 0;
  let claimedListings = 0;
  let collectedListings = 0;
  let recoveredListings = 0;

  for (const listing of listings) {
    if (listing.status === 'listed') openListings += 1;
    else if (listing.status === 'claimed') claimedListings += 1;
    else if (listing.status === 'collected') collectedListings += 1;
    else if (
      listing.status === 'recovered' &&
      typeof listing.verifiedWeightKg === 'number' &&
      listing.verifiedWeightKg > 0
    ) {
      recoveredListings += 1;
      const rt = routeTotals.get(listing.routeType);
      if (rt) {
        rt.count += 1;
        rt.verifiedKg = Number((rt.verifiedKg + listing.verifiedWeightKg).toFixed(3));
      }
    }
  }

  return {
    overview: {
      itemsScanned: items.length,
      reloopRouted,
      pendingCount,
      collectedCount,
      verifiedRecoveredCount,
      verifiedDivertedKg: Number(verifiedDivertedKg.toFixed(3)),
      excludedTestItems,
    },
    byMaterial: [...materialMap.entries()]
      .map(([materialKey, v]) => ({ materialKey, ...v }))
      .sort((a, b) => b.count - a.count),
    byCategory: [...categoryMap.entries()]
      .map(([category, v]) => ({ category, ...v }))
      .sort((a, b) => b.count - a.count),
    byDate: [...dateMap.entries()]
      .map(([date, v]) => ({ date, ...v }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    contamination: {
      ratePct: items.length > 0 ? Number(((contaminatedCount / items.length) * 100).toFixed(1)) : 0,
      contaminatedCount,
      reasons: [...reasonMap.entries()]
        .map(([reason, count]) => ({ reason, count }))
        .sort((a, b) => b.count - a.count),
      affectedItems,
    },
    collections: {
      openListings,
      claimedListings,
      collectedListings,
      recoveredListings,
    },
    recoveryByRoute: [...routeTotals.entries()].map(([routeType, v]) => ({
      routeType,
      ...v,
    })),
    locations: [...locStatsMap.values()],
  };
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildOpsCsvReport(items: OpsItemInput[]): string {
  const cleanItems = items.filter((i) => !i.isTestRecord);
  const headers = [
    'Item ID',
    'Title',
    'Material Key',
    'Final Category',
    'Lifecycle Status',
    'Location',
    'Contamination Flags',
    'Estimated Weight (kg)',
    'Verified Recovered Weight (kg)',
    'Created At',
  ];

  const rows = cleanItems.map((item) => [
    item.id,
    item.title,
    item.materialKey,
    item.finalCategory,
    item.currentStatus,
    item.locationName,
    item.contaminationFlags.join('; '),
    item.estimatedWeightKg.toFixed(3),
    item.currentStatus === 'recovered' && item.verifiedWeightKg !== null
      ? item.verifiedWeightKg.toFixed(3)
      : '0.000',
    item.createdAt,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
