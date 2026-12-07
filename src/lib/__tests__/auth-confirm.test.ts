import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  createServerSupabase: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabase: mocks.createServerSupabase,
}));

import { GET as confirmGet } from '@/app/auth/confirm/route';
import { sanitizeNextPath } from '@/lib/auth-redirect';

describe('SSR /auth/confirm callback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('prevents open redirects in next parameter', () => {
    expect(sanitizeNextPath('/ops')).toBe('/ops');
    expect(sanitizeNextPath('https://evil.com/phish')).toBe('/dashboard');
    expect(sanitizeNextPath('//evil.com')).toBe('/dashboard');
    expect(sanitizeNextPath('/\\evil.com')).toBe('/dashboard');
    expect(sanitizeNextPath(null)).toBe('/dashboard');
  });

  it('redirects missing tokens to /login?auth_error=missing_token', async () => {
    mocks.createServerSupabase.mockResolvedValue({ auth: {} });
    const req = new NextRequest('https://wasteos-sharmao07.vercel.app/auth/confirm');
    const res = await confirmGet(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://wasteos-sharmao07.vercel.app/login?auth_error=missing_token'
    );
  });

  it('verifies OTP token_hash and redirects safely to /dashboard?verified=1', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({ error: null });
    mocks.createServerSupabase.mockResolvedValue({ auth: { verifyOtp } });

    const req = new NextRequest(
      'https://wasteos-sharmao07.vercel.app/auth/confirm?token_hash=abc123&type=email&next=/ops'
    );
    const res = await confirmGet(req);

    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'abc123', type: 'email' });
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://wasteos-sharmao07.vercel.app/ops?verified=1'
    );
  });

  it('redirects invalid or expired tokens to /login?auth_error=invalid_or_expired', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({ error: { message: 'Token expired' } });
    mocks.createServerSupabase.mockResolvedValue({ auth: { verifyOtp } });

    const req = new NextRequest(
      'https://wasteos-sharmao07.vercel.app/auth/confirm?token_hash=expired&type=email&next=https://evil.com'
    );
    const res = await confirmGet(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://wasteos-sharmao07.vercel.app/login?auth_error=invalid_or_expired'
    );
  });
});
