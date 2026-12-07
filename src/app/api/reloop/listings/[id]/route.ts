import { NextResponse } from 'next/server';
import { getWorkspaceContext } from '@/lib/auth';
import { mapMarketplaceListingRow, mapRpcErrorStatus } from '@/lib/reloop-service';
import { createServerSupabase } from '@/lib/supabase/server';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  const { data, error } = await supabase.rpc('list_marketplace_listings');
  if (error) {
    return NextResponse.json({ error: error.message }, { status: mapRpcErrorStatus(error.message) });
  }

  const match = (data ?? []).find((r: Record<string, unknown>) => String(r.id) === id);
  if (!match) {
    return NextResponse.json({ error: 'Recovery listing not found or unauthorized.' }, { status: 404 });
  }

  const listing = mapMarketplaceListingRow(match);
  const isOrgMember = ctx.memberships.some((m) => m.orgId === listing.orgId);

  let scanImageUrl: string | null = null;
  let evidenceUrl: string | null = null;
  let events: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    note: string;
    weightVerifiedKg: number | null;
    createdAt: string;
  }> = [];

  if (isOrgMember) {
    const [{ data: itemRow }, { data: eventRows }] = await Promise.all([
      supabase.from('items').select('image_path').eq('id', listing.itemId).maybeSingle(),
      supabase
        .from('status_events')
        .select('id, from_status, to_status, note, weight_verified_kg, created_at')
        .eq('item_id', listing.itemId)
        .order('created_at', { ascending: true }),
    ]);

    if (itemRow?.image_path) {
      const { data: signed } = await supabase.storage
        .from('waste-scans')
        .createSignedUrl(itemRow.image_path, 300);
      scanImageUrl = signed?.signedUrl ?? null;
    }

    events = (eventRows ?? []).map((ev) => ({
      id: ev.id,
      fromStatus: ev.from_status,
      toStatus: ev.to_status,
      note: ev.note ?? '',
      weightVerifiedKg: ev.weight_verified_kg !== null ? Number(ev.weight_verified_kg) : null,
      createdAt: ev.created_at,
    }));
  }

  if (listing.evidencePath && (isOrgMember || listing.claimedBy === ctx.userId)) {
    const { data: signedEv } = await supabase.storage
      .from('recovery-evidence')
      .createSignedUrl(listing.evidencePath, 300);
    evidenceUrl = signedEv?.signedUrl ?? null;
  }

  return NextResponse.json({
    ok: true,
    listing,
    scanImageUrl,
    evidenceUrl,
    events,
  });
}
