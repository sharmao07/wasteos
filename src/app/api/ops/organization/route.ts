import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getWorkspaceContext } from '@/lib/auth';
import { canManageOrganization } from '@/lib/lifecycle';
import { createServerSupabase } from '@/lib/supabase/server';

const UpdateOrgSchema = z.object({
  orgId: z.string().uuid('Invalid organization ID.'),
  name: z.string().min(2).max(100),
  region: z.string().min(2).max(40),
  industrialComposting: z.boolean(),
  strictContamination: z.boolean(),
});

export async function PATCH(req: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = UpdateOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid organization settings.' },
      { status: 400 }
    );
  }

  const membership = ctx.memberships.find((m) => m.orgId === parsed.data.orgId);
  if (!membership || !canManageOrganization(membership.role)) {
    return NextResponse.json(
      { error: 'Forbidden: only organization admins can update facility settings.' },
      { status: 403 }
    );
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  const { error } = await supabase
    .from('organizations')
    .update({
      name: parsed.data.name,
      region: parsed.data.region,
      industrial_composting: parsed.data.industrialComposting,
      strict_contamination: parsed.data.strictContamination,
    })
    .eq('id', parsed.data.orgId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  return NextResponse.json({ ok: true });
}
