import { NextResponse } from 'next/server';
import { getWorkspaceContext } from '@/lib/auth';
import { mapRpcErrorStatus } from '@/lib/reloop-service';
import { createServerSupabase } from '@/lib/supabase/server';

export async function POST(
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

  const { error } = await supabase.rpc('claim_recovery_listing', {
    p_listing_id: id,
    p_claimer_org_id: ctx.activeOrganization?.id ?? null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: mapRpcErrorStatus(error.message) });
  }

  return NextResponse.json({ ok: true, status: 'claimed' });
}
