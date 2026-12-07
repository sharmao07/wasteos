import { Suspense } from 'react';
import { ReloopCreateForm, type EligibleScanItem } from '@/components/reloop-create-form';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { getWorkspaceContext } from '@/lib/auth';
import { isItemEligibleForReloop } from '@/lib/lifecycle';
import { createServerSupabase } from '@/lib/supabase/server';

async function ReloopCreateContent() {
  const ctx = await getWorkspaceContext();
  let eligibleItems: EligibleScanItem[] = [];

  if (ctx.authenticated && ctx.activeOrganization && ctx.activeMembership) {
    const supabase = await createServerSupabase();
    if (supabase) {
      const [{ data: itemRows }, { data: existingListings }] = await Promise.all([
        supabase
          .from('items')
          .select(
            'id, title, image_path, materials_json, material_key, final_category, condition, confidence, estimated_weight_kg, recommendation_summary, location_id, current_status, created_at'
          )
          .eq('org_id', ctx.activeOrganization.id)
          .in('current_status', ['scanned', 'flagged'])
          .order('created_at', { ascending: false })
          .limit(30),
        supabase
          .from('recovery_listings')
          .select('item_id')
          .eq('org_id', ctx.activeOrganization.id),
      ]);

      const listedSet = new Set((existingListings ?? []).map((r) => r.item_id));

      const filtered = (itemRows ?? []).filter((row) => {
        if (listedSet.has(row.id)) return false;
        return isItemEligibleForReloop(
          row.current_status,
          row.final_category,
          ctx.activeMembership!.role
        ).eligible;
      });

      eligibleItems = await Promise.all(
        filtered.map(async (row) => {
          let signedImageUrl: string | null = null;
          if (row.image_path) {
            const { data: signed } = await supabase.storage
              .from('waste-scans')
              .createSignedUrl(row.image_path, 300);
            signedImageUrl = signed?.signedUrl ?? null;
          }
          return {
            id: row.id,
            title: row.title,
            materialKey: row.material_key,
            materials: Array.isArray(row.materials_json) ? row.materials_json.map(String) : [],
            finalCategory: row.final_category,
            condition: row.condition,
            confidence: Number(row.confidence),
            estimatedWeightKg: Number(row.estimated_weight_kg),
            recommendationSummary: row.recommendation_summary,
            locationId: row.location_id,
            currentStatus: row.current_status,
            signedImageUrl,
            createdAt: row.created_at,
          };
        })
      );
    }
  }

  return (
    <ReloopCreateForm
      authenticated={ctx.authenticated}
      activeOrganization={ctx.activeOrganization}
      locations={ctx.locations}
      eligibleItems={eligibleItems}
    />
  );
}

export default function ReloopCreatePage() {
  return (
    <WorkspaceLayout>
      <Suspense fallback={<div className="h-96 rounded-lg border bg-card" />}>
        <ReloopCreateContent />
      </Suspense>
    </WorkspaceLayout>
  );
}
