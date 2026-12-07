import type { WorkspaceContext } from './auth';
import { canManageOrganization } from './lifecycle';
import {
  computeOpsAnalytics,
  filterByDateRange,
  type OpsDashboardAnalytics,
  type OpsItemInput,
  type OpsListingInput,
} from './ops-analytics';
import type { MemberRole } from './types';

export interface OpsMemberRow {
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  role: MemberRole;
  isActive: boolean;
}

export interface OpsDashboardPayload {
  analytics: OpsDashboardAnalytics;
  items: OpsItemInput[];
  members: OpsMemberRow[];
  isAdmin: boolean;
}

export async function loadOpsDashboardData(
  supabase: any, // eslint-disable-line @typescript-eslint/no-explicit-any
  ctx: WorkspaceContext,
  filters?: { from?: string | null; to?: string | null }
): Promise<OpsDashboardPayload> {
  const org = ctx.activeOrganization!;
  const isAdmin = ctx.activeMembership
    ? canManageOrganization(ctx.activeMembership.role)
    : false;

  const [{ data: itemRows, error: itemErr }, { data: listingRows, error: listingErr }] =
    await Promise.all([
      supabase
        .from('items')
        .select(
          'id, title, material_key, final_category, current_status, contamination_flags, estimated_weight_kg, location_id, is_test_record, created_at, locations(name, building_code), status_events(to_status, weight_verified_kg, created_at)'
        )
        .eq('org_id', org.id)
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('recovery_listings')
        .select('id, item_id, title, route_type, status, verified_weight_kg, created_at, items(is_test_record)')
        .eq('org_id', org.id)
        .order('created_at', { ascending: false })
        .limit(500),
    ]);

  if (itemErr) {
    throw new Error(`Unable to load facility items: ${itemErr.message}`);
  }
  if (listingErr) {
    throw new Error(`Unable to load recovery listings: ${listingErr.message}`);
  }

  const mappedItems: OpsItemInput[] = (itemRows ?? []).map((row: Record<string, unknown>) => {
    const loc = Array.isArray(row.locations) ? row.locations[0] : row.locations;
    const events = Array.isArray(row.status_events)
      ? (row.status_events as Array<Record<string, unknown>>)
      : [];
    const recoveredEv = [...events]
      .reverse()
      .find((ev) => ev.to_status === 'recovered' && ev.weight_verified_kg !== null);

    return {
      id: String(row.id),
      title: String(row.title),
      materialKey: String(row.material_key ?? 'unknown'),
      finalCategory: row.final_category as OpsItemInput['finalCategory'],
      currentStatus: row.current_status as OpsItemInput['currentStatus'],
      contaminationFlags: Array.isArray(row.contamination_flags)
        ? row.contamination_flags.map(String)
        : [],
      estimatedWeightKg: Number(row.estimated_weight_kg ?? 0),
      verifiedWeightKg: recoveredEv ? Number(recoveredEv.weight_verified_kg) : null,
      locationId: (row.location_id as string | null) ?? null,
      locationName: loc
        ? `${(loc as Record<string, unknown>).name} (${(loc as Record<string, unknown>).building_code})`
        : 'Unspecified location',
      isTestRecord: Boolean(row.is_test_record),
      createdAt: String(row.created_at),
    };
  });

  const mappedListings: OpsListingInput[] = (listingRows ?? []).map(
    (row: Record<string, unknown>) => {
      const joinedItem = Array.isArray(row.items) ? row.items[0] : row.items;
      return {
        id: String(row.id),
        itemId: String(row.item_id),
        title: String(row.title),
        routeType: row.route_type as OpsListingInput['routeType'],
        status: row.status as OpsListingInput['status'],
        verifiedWeightKg:
          row.verified_weight_kg !== null && row.verified_weight_kg !== undefined
            ? Number(row.verified_weight_kg)
            : null,
        isTestRecord: Boolean(
          joinedItem && typeof joinedItem === 'object'
            ? (joinedItem as Record<string, unknown>).is_test_record
            : false
        ),
        createdAt: String(row.created_at),
      };
    }
  );

  const filteredItems = filterByDateRange(mappedItems, filters?.from, filters?.to);
  const filteredListings = filterByDateRange(mappedListings, filters?.from, filters?.to);

  const analytics = computeOpsAnalytics(filteredItems, filteredListings, ctx.locations);

  let members: OpsMemberRow[] = [];
  if (isAdmin) {
    const { data: memberRows } = await supabase
      .from('memberships')
      .select('id, user_id, role, is_active, profiles(display_name, email)')
      .eq('org_id', org.id)
      .order('created_at', { ascending: true });

    members = (memberRows ?? []).map((row: Record<string, unknown>) => {
      const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return {
        membershipId: String(row.id),
        userId: String(row.user_id),
        displayName: prof ? String((prof as Record<string, unknown>).display_name) : 'Member',
        email: prof ? String((prof as Record<string, unknown>).email) : '',
        role: row.role as MemberRole,
        isActive: Boolean(row.is_active),
      };
    });
  }

  return {
    analytics,
    items: filteredItems.filter((i) => !i.isTestRecord),
    members,
    isAdmin,
  };
}
