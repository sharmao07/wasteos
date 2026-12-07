import { Suspense } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { ReloopDetail, type ListingTimelineEvent } from '@/components/reloop-detail';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getWorkspaceContext } from '@/lib/auth';
import { mapMarketplaceListingRow } from '@/lib/reloop-service';
import { createServerSupabase } from '@/lib/supabase/server';

async function ReloopDetailContent({ id }: { id: string }) {
  const ctx = await getWorkspaceContext();

  if (!ctx.authenticated || !ctx.userId) {
    return (
      <Alert>
        <Lock className="size-4" />
        <AlertTitle>Sign in required</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span>Sign in on /login to view recovery listing details and handover status.</span>
          <Button render={<Link href="/login" />} size="sm">
            Sign in
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Supabase unavailable</AlertTitle>
        <AlertDescription>Configure Supabase environment variables to load listings.</AlertDescription>
      </Alert>
    );
  }

  const { data } = await supabase.rpc('list_marketplace_listings');
  const match = (data ?? []).find((r: Record<string, unknown>) => String(r.id) === id);

  if (!match) {
    return (
      <Alert>
        <AlertTitle>Listing not found</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span>This listing does not exist or is restricted to members of its organization.</span>
          <Button render={<Link href="/reloop" />} variant="outline" size="sm">
            Back to Marketplace
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const listing = mapMarketplaceListingRow(match);
  const isOwningOrgMember = ctx.memberships.some((m) => m.orgId === listing.orgId);

  let scanImageUrl: string | null = null;
  let evidenceUrl: string | null = null;
  let events: ListingTimelineEvent[] = [];

  if (isOwningOrgMember) {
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

  if (listing.evidencePath && (isOwningOrgMember || listing.claimedBy === ctx.userId)) {
    const { data: signedEv } = await supabase.storage
      .from('recovery-evidence')
      .createSignedUrl(listing.evidencePath, 300);
    evidenceUrl = signedEv?.signedUrl ?? null;
  }

  return (
    <ReloopDetail
      listing={listing}
      userId={ctx.userId}
      userRole={ctx.activeMembership?.role ?? null}
      isOwningOrgMember={isOwningOrgMember}
      scanImageUrl={scanImageUrl}
      evidenceUrl={evidenceUrl}
      events={events}
    />
  );
}

export default async function ReloopListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <WorkspaceLayout>
      <Suspense fallback={<div className="h-96 rounded-lg border bg-card" />}>
        <ReloopDetailContent id={id} />
      </Suspense>
    </WorkspaceLayout>
  );
}
