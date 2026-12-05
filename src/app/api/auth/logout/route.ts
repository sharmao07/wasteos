import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createServerSupabase } from '@/lib/supabase/server';
import { ACTIVE_ORG_COOKIE } from '@/lib/auth';

export async function POST() {
  const supabase = await createServerSupabase();
  if (supabase) {
    await supabase.auth.signOut();
  }

  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_ORG_COOKIE);

  return NextResponse.json({ ok: true });
}
