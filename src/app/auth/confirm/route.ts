import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { sanitizeNextPath } from '@/lib/auth-redirect';
import { createServerSupabase } from '@/lib/supabase/server';

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get('token_hash');
  const rawType = searchParams.get('type');
  const code = searchParams.get('code');
  const safeNext = sanitizeNextPath(searchParams.get('next'), '/dashboard');

  const supabase = await createServerSupabase();
  if (!supabase) {
    const errUrl = new URL('/login?auth_error=service_unavailable', request.url);
    return NextResponse.redirect(errUrl);
  }

  if (tokenHash && rawType && ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: rawType as EmailOtpType,
    });

    if (!error) {
      const targetPath = rawType === 'recovery' ? '/settings' : safeNext;
      const dest = new URL(targetPath, request.url);
      dest.searchParams.set('verified', rawType === 'recovery' ? 'recovery' : '1');
      return NextResponse.redirect(dest);
    }

    const errUrl = new URL('/login?auth_error=invalid_or_expired', request.url);
    return NextResponse.redirect(errUrl);
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const dest = new URL(safeNext, request.url);
      dest.searchParams.set('verified', '1');
      return NextResponse.redirect(dest);
    }

    const errUrl = new URL('/login?auth_error=invalid_or_expired', request.url);
    return NextResponse.redirect(errUrl);
  }

  const missingUrl = new URL('/login?auth_error=missing_token', request.url);
  return NextResponse.redirect(missingUrl);
}
