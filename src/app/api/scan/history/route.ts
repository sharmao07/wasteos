import { NextResponse } from 'next/server';
import { getWorkspaceContext } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';

export async function GET(req: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const requestedOrgId = (searchParams.get('orgId') ?? ctx.activeOrganization?.id ?? '').trim();
  const membership = ctx.memberships.find((m) => m.orgId === requestedOrgId);
  if (!membership) {
    return NextResponse.json(
      { error: 'Forbidden: you do not hold an active membership in this organization.' },
      { status: 403 }
    );
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  const { data: rows, error } = await supabase
    .from('items')
    .select(
      'id, title, image_path, material_key, final_category, confidence, current_status, requires_human_review, location_id, created_at, locations(name, building_code)'
    )
    .eq('org_id', membership.orgId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const items = await Promise.all(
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

  return NextResponse.json({ ok: true, items });
}
