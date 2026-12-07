import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getWorkspaceContext } from '@/lib/auth';
import { evaluateWasteRules } from '@/lib/rules-engine';
import { fetchRulesForOrganization } from '@/lib/scan-persistence';
import { ClientDetectedItemSchema, validateAndClampBox } from '@/lib/scan-schema';
import { createServerSupabase } from '@/lib/supabase/server';

const EvaluatePayloadSchema = z.object({
  orgId: z.string().uuid('Invalid organization ID.'),
  items: z.array(ClientDetectedItemSchema).min(1).max(20),
  clarifications: z
    .record(
      z.string(),
      z.object({
        isCleanAfterRinse: z.boolean().optional(),
        powersOn: z.boolean().optional(),
      })
    )
    .optional(),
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
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = EvaluatePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid evaluation payload.' },
      { status: 400 }
    );
  }

  const membership = ctx.memberships.find((m) => m.orgId === parsed.data.orgId);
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

  try {
    const rules = await fetchRulesForOrganization(supabase, membership.orgId);
    const decisions = parsed.data.items.map((item) => {
      const clampedBox = validateAndClampBox(item.box_2d);
      const itemClarification = parsed.data.clarifications?.[item.id];
      return evaluateWasteRules(
        { ...item, box_2d: clampedBox },
        membership.organization!,
        rules,
        itemClarification
      );
    });

    return NextResponse.json({
      ok: true,
      orgId: membership.orgId,
      orgName: membership.organization.name,
      decisions,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to evaluate facility rules.' },
      { status: 400 }
    );
  }
}
