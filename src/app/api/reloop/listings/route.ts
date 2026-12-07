import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getWorkspaceContext } from '@/lib/auth';
import { computeReloopMetrics } from '@/lib/lifecycle';
import { mapMarketplaceListingRow, mapRpcErrorStatus } from '@/lib/reloop-service';
import { createServerSupabase } from '@/lib/supabase/server';

const CreateListingSchema = z.object({
  itemId: z.string().uuid('Invalid scanned item ID.'),
  routeType: z.enum(['reuse', 'repair', 'donate', 'resale', 'recycle']),
  title: z.string().min(3, 'Title must be at least 3 characters.').max(120),
  description: z.string().max(500).optional(),
  itemCondition: z.string().min(2).max(40).default('used'),
  quantity: z.coerce.number().int().min(1).max(1000).default(1),
  pickupLocationId: z.string().uuid('Invalid pickup location ID.').nullable().optional(),
  pickupWindow: z.string().max(120).optional(),
  isCrossOrgOpen: z.boolean().default(false),
});

export async function GET(req: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  const { data, error } = await supabase.rpc('list_marketplace_listings');
  if (error) {
    return NextResponse.json({ error: error.message }, { status: mapRpcErrorStatus(error.message) });
  }

  const allListings = (data ?? []).map((row: Record<string, unknown>) => mapMarketplaceListingRow(row));
  const orgScoped = ctx.activeOrganization
    ? allListings.filter((l: (typeof allListings)[number]) => l.orgId === ctx.activeOrganization!.id)
    : allListings;
  const metrics = computeReloopMetrics(orgScoped);

  const { searchParams } = new URL(req.url);
  const routeFilter = searchParams.get('route')?.trim();
  const categoryFilter = searchParams.get('category')?.trim();
  const statusFilter = searchParams.get('status')?.trim();
  const locationFilter = searchParams.get('locationId')?.trim();
  const search = searchParams.get('q')?.trim().toLowerCase();
  const scope = searchParams.get('scope')?.trim() || 'all';

  const filtered = allListings.filter((listing: (typeof allListings)[number]) => {
    if (scope === 'mine' && listing.createdBy !== ctx.userId) return false;
    if (scope === 'claims' && listing.claimedBy !== ctx.userId) return false;
    if (scope === 'org' && ctx.activeOrganization && listing.orgId !== ctx.activeOrganization.id) {
      return false;
    }
    if (routeFilter && routeFilter !== 'all' && listing.routeType !== routeFilter) return false;
    if (categoryFilter && categoryFilter !== 'all' && listing.finalCategory !== categoryFilter) {
      return false;
    }
    if (statusFilter && statusFilter !== 'all' && listing.status !== statusFilter) return false;
    if (locationFilter && locationFilter !== 'all' && listing.pickupLocationId !== locationFilter) {
      return false;
    }
    if (search) {
      const haystack = `${listing.title} ${listing.materialKey} ${listing.orgName} ${listing.description ?? ''}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  return NextResponse.json({
    ok: true,
    listings: filtered,
    metrics,
  });
}

export async function POST(req: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = CreateListingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid listing payload.' },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  const { data: listingId, error } = await supabase.rpc('create_recovery_listing', {
    p_item_id: parsed.data.itemId,
    p_route_type: parsed.data.routeType,
    p_title: parsed.data.title,
    p_description: parsed.data.description ?? null,
    p_item_condition: parsed.data.itemCondition,
    p_quantity: parsed.data.quantity,
    p_pickup_location_id: parsed.data.pickupLocationId ?? null,
    p_pickup_window: parsed.data.pickupWindow ?? null,
    p_is_cross_org_open: parsed.data.isCrossOrgOpen,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: mapRpcErrorStatus(error.message) });
  }

  return NextResponse.json({ ok: true, listingId }, { status: 201 });
}
