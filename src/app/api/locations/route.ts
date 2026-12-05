import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getWorkspaceContext } from '@/lib/auth';
import { canManageOrganization } from '@/lib/lifecycle';
import { createServerSupabase } from '@/lib/supabase/server';

const CreateLocationSchema = z.object({
  orgId: z.string().uuid('Invalid organization ID.'),
  name: z.string().min(2, 'Location name is required.').max(80),
  buildingCode: z.string().min(2, 'Building code is required.').max(20),
  zoneNotes: z.string().max(240).optional(),
});

export async function POST(req: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = CreateLocationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid location payload.' },
      { status: 400 }
    );
  }

  // Server-side authorization check backed by Supabase RLS
  const membership = ctx.memberships.find((m) => m.orgId === parsed.data.orgId);
  if (!membership || !canManageOrganization(membership.role)) {
    return NextResponse.json(
      { error: 'Forbidden: only organization admins can create facility locations.' },
      { status: 403 }
    );
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  const { data, error } = await supabase
    .from('locations')
    .insert({
      org_id: parsed.data.orgId,
      name: parsed.data.name,
      building_code: parsed.data.buildingCode.toUpperCase(),
      zone_notes: parsed.data.zoneNotes ?? null,
    })
    .select('id, org_id, name, building_code, zone_notes')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, location: data }, { status: 201 });
}
