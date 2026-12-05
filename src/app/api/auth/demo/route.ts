import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabase } from '@/lib/supabase/server';
import { getIntegrationStatus } from '@/lib/env';

const DemoPersonaRequestSchema = z.object({
  persona: z.enum(['student', 'partner', 'org_admin']),
});

export async function POST(req: Request) {
  const status = getIntegrationStatus();

  if (!status.supabasePublicConfigured) {
    return NextResponse.json(
      {
        error:
          'Supabase Auth is not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
      },
      { status: 503 }
    );
  }

  if (!status.demoModeEnabled) {
    return NextResponse.json(
      {
        error:
          'Demo persona switching is disabled. Set DEMO_MODE_ENABLED=true and provision dedicated demo accounts in Supabase Auth.',
      },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = DemoPersonaRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid demo persona requested.' }, { status: 400 });
  }

  const credMap = {
    student: {
      email: process.env.DEMO_STUDENT_EMAIL,
      password: process.env.DEMO_STUDENT_PASSWORD,
    },
    partner: {
      email: process.env.DEMO_PARTNER_EMAIL,
      password: process.env.DEMO_PARTNER_PASSWORD,
    },
    org_admin: {
      email: process.env.DEMO_ADMIN_EMAIL,
      password: process.env.DEMO_ADMIN_PASSWORD,
    },
  }[parsed.data.persona];

  if (!credMap.email || !credMap.password) {
    return NextResponse.json(
      {
        error: `Demo credentials for persona "${parsed.data.persona}" are not provisioned in server environment variables.`,
      },
      { status: 503 }
    );
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase client unavailable.' }, { status: 503 });
  }

  // Real authenticated Supabase session for the isolated demo user (never client-side role spoofing)
  const { data, error } = await supabase.auth.signInWithPassword({
    email: credMap.email,
    password: credMap.password,
  });

  if (error || !data.user) {
    return NextResponse.json(
      { error: error?.message ?? 'Failed to sign in demo account.' },
      { status: 401 }
    );
  }

  return NextResponse.json({
    ok: true,
    persona: parsed.data.persona,
    userId: data.user.id,
  });
}
