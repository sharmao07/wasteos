import { Suspense } from 'react';
import { ReloopMarketplace } from '@/components/reloop-marketplace';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { WorkspaceSkeleton } from '@/components/workspace-skeleton';
import { getWorkspaceContext } from '@/lib/auth';
import { mapMarketplaceListingRow } from '@/lib/reloop-service';
import { createServerSupabase } from '@/lib/supabase/server';
import type { MarketplaceListing } from '@/lib/types';

async function ReloopContent() {
  const ctx = await getWorkspaceContext();
  let initialListings: MarketplaceListing[] = [];

  if (ctx.authenticated) {
    const supabase = await createServerSupabase();
    if (supabase) {
      const { data } = await supabase.rpc('list_marketplace_listings');
      initialListings = (data ?? []).map((row: Record<string, unknown>) =>
        mapMarketplaceListingRow(row)
      );
    }
  }

  return (
    <ReloopMarketplace
      authenticated={ctx.authenticated}
      userId={ctx.userId}
      userRole={ctx.activeMembership?.role ?? null}
      activeOrganization={ctx.activeOrganization}
      locations={ctx.locations}
      initialListings={initialListings}
    />
  );
}

export default function ReloopPage() {
  return (
    <WorkspaceLayout>
      <Suspense fallback={<WorkspaceSkeleton />}>
        <ReloopContent />
      </Suspense>
    </WorkspaceLayout>
  );
}
