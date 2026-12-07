import { NextResponse } from 'next/server';
import { getWorkspaceContext } from '@/lib/auth';
import { loadOpsDashboardData } from '@/lib/ops-service';
import { createServerSupabase } from '@/lib/supabase/server';

export async function GET(req: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const requestedOrgId = (searchParams.get('orgId') ?? ctx.activeOrganization?.id ?? '').trim();
  const membership = ctx.memberships.find((m) => m.orgId === requestedOrgId);
  if (!membership || !membership.organization) {
    return NextResponse.json(
      { error: 'Forbidden: you do not hold an active membership in this organization.' },
      { status: 403 }
    );
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  const from = searchParams.get('from')?.trim() || null;
  const to = searchParams.get('to')?.trim() || null;

  try {
    const data = await loadOpsDashboardData(
      supabase,
      {
        ...ctx,
        activeMembership: membership,
        activeOrganization: membership.organization,
      },
      { from, to }
    );
    return NextResponse.json({ ok: true, orgId: membership.orgId, ...data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load operations metrics.' },
      { status: 400 }
    );
  }
}
