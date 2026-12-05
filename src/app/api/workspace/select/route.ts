import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { ACTIVE_ORG_COOKIE, getWorkspaceContext } from '@/lib/auth';

const SelectOrgSchema = z.object({
  orgId: z.string().uuid('Invalid organization ID.'),
});

export async function POST(req: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = SelectOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid organization ID.' }, { status: 400 });
  }

  // Strictly verify the requested orgId belongs to the authenticated user's memberships
  const belongs = ctx.memberships.some((m) => m.orgId === parsed.data.orgId);
  if (!belongs) {
    return NextResponse.json(
      { error: 'Forbidden: you do not hold an active membership in that organization.' },
      { status: 403 }
    );
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORG_COOKIE, parsed.data.orgId, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });

  return NextResponse.json({ ok: true, orgId: parsed.data.orgId });
}
