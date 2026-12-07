import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getWorkspaceContext } from '@/lib/auth';
import { mapRpcErrorStatus } from '@/lib/reloop-service';
import { createServerSupabase } from '@/lib/supabase/server';

const CollectSchema = z.object({
  note: z.string().max(240).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { id } = await context.params;
  let note: string | undefined;
  try {
    const body = await req.json();
    const parsed = CollectSchema.safeParse(body);
    if (parsed.success) note = parsed.data.note;
  } catch {
    // Optional JSON body
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  const { error } = await supabase.rpc('mark_listing_collected', {
    p_listing_id: id,
    p_note: note ?? null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: mapRpcErrorStatus(error.message) });
  }

  return NextResponse.json({ ok: true, status: 'collected' });
}
