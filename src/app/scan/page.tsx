import { Suspense } from 'react';
import { ScanWorkspace, type SavedScanItemSummary } from '@/components/scan-workspace';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { WorkspaceSkeleton } from '@/components/workspace-skeleton';
import { getWorkspaceContext } from '@/lib/auth';
import { getIntegrationStatus } from '@/lib/env';
import { createServerSupabase } from '@/lib/supabase/server';

async function ScanContent() {
  const [ctx, status] = await Promise.all([
    getWorkspaceContext(),
    Promise.resolve(getIntegrationStatus()),
  ]);

  let initialHistory: SavedScanItemSummary[] = [];

  if (ctx.authenticated && ctx.activeOrganization) {
    const supabase = await createServerSupabase();
    if (supabase) {
      const { data: rows } = await supabase
        .from('items')
        .select(
          'id, title, image_path, material_key, final_category, confidence, current_status, requires_human_review, created_at, locations(name, building_code)'
        )
        .eq('org_id', ctx.activeOrganization.id)
        .order('created_at', { ascending: false })
        .limit(8);

      initialHistory = await Promise.all(
        (rows ?? []).map(async (row) => {
          let signedImageUrl: string | null = null;
          if (row.image_path) {
            const { data: signed } = await supabase.storage
              .from('waste-scans')
              .createSignedUrl(row.image_path, 300);
            signedImageUrl = signed?.signedUrl ?? null;
          }
          const loc = Array.isArray(row.locations) ? row.locations[0] : row.locations;
          return {
            id: row.id,
            title: row.title,
            materialKey: row.material_key,
            finalCategory: row.final_category,
            confidence: Number(row.confidence),
            currentStatus: row.current_status,
            requiresHumanReview: Boolean(row.requires_human_review),
            locationName: loc ? `${loc.name} (${loc.building_code})` : 'Unspecified location',
            signedImageUrl,
            createdAt: row.created_at,
          };
        })
      );
    }
  }

  return (
    <ScanWorkspace
      authenticated={ctx.authenticated}
      geminiConfigured={status.geminiConfigured}
      geminiModel={status.geminiModel}
      maxDetectedObjects={status.maxDetectedObjects}
      activeOrganization={ctx.activeOrganization}
      locations={ctx.locations}
      initialHistory={initialHistory}
    />
  );
}

export default function ScanPage() {
  return (
    <WorkspaceLayout>
      <Suspense fallback={<WorkspaceSkeleton />}>
        <ScanContent />
      </Suspense>
    </WorkspaceLayout>
  );
}
