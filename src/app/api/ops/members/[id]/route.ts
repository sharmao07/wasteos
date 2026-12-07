import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getWorkspaceContext } from '@/lib/auth';
import { canModifyMembershipRole } from '@/lib/lifecycle';
import { createServerSupabase } from '@/lib/supabase/server';

const UpdateMemberSchema = z.object({
  orgId: z.string().uuid('Invalid organization ID.'),
  role: z.enum(['student', 'partner', 'org_admin']),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { id: membershipId } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = UpdateMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid member update.' },
      { status: 400 }
    );
  }

  const actorMembership = ctx.memberships.find((m) => m.orgId === parsed.data.orgId);
  if (!actorMembership) {
    return NextResponse.json({ error: 'Forbidden: not a member of this organization.' }, { status: 403 });
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  const { data: targetRow, error: targetErr } = await supabase
    .from('memberships')
    .select('id, user_id, org_id')
    .eq('id', membershipId)
    .eq('org_id', parsed.data.orgId)
    .maybeSingle();

  if (targetErr || !targetRow) {
    return NextResponse.json({ error: 'Membership record not found.' }, { status: 404 });
  }

  const check = canModifyMembershipRole(
    ctx.userId,
    targetRow.user_id,
    actorMembership.role,
    parsed.data.role
  );
  if (!check.allowed) {
    return NextResponse.json({ error: check.reason }, { status: 403 });
  }

  const { error: updateErr } = await supabase
    .from('memberships')
    .update({
      role: parsed.data.role,
      ...(parsed.data.isActive !== undefined ? { is_active: parsed.data.isActive } : {}),
    })
    .eq('id', membershipId)
    .eq('org_id', parsed.data.orgId);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 403 });
  }

  return NextResponse.json({ ok: true, membershipId, role: parsed.data.role });
}
