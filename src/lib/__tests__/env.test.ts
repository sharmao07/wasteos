import { describe, expect, it } from 'vitest';
import { getIntegrationStatus, validatePublicEnv, validateServerEnv } from '@/lib/env';

describe('env validation', () => {
  it('treats empty and template placeholder values as missing', () => {
    const status = getIntegrationStatus({
      NEXT_PUBLIC_SUPABASE_URL: 'https://your-project-ref.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'your-supabase-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: '',
      DEMO_MODE_ENABLED: 'false',
    });

    expect(status.supabasePublicConfigured).toBe(false);
    expect(status.supabaseServiceConfigured).toBe(false);
    expect(status.geminiConfigured).toBe(false);
    expect(status.demoModeEnabled).toBe(false);
    expect(status.missingForPhase1).toEqual([
      'NEXT_PUBLIC_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    ]);
  });

  it('considers Phase 1 ready with URL and publishable/anon key without requiring service-role key', () => {
    const status = getIntegrationStatus({
      NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefg.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_test_key_123456',
    });

    expect(status.supabasePublicConfigured).toBe(true);
    expect(status.supabaseServiceConfigured).toBe(false);
    expect(status.missingForPhase1).toEqual([]);
  });

  it('recognizes valid Supabase and isolated demo persona configuration', () => {
    const pub = validatePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefg.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'supabase-anon-test-token-123456',
    });
    const srv = validateServerEnv({
      SUPABASE_SERVICE_ROLE_KEY: 'supabase-service-test-token-123456',
      GEMINI_API_KEY: 'gemini-api-test-token-123456',
      DEMO_MODE_ENABLED: 'true',
      DEMO_STUDENT_EMAIL: 'student@wasteos.demo',
      DEMO_STUDENT_PASSWORD: 'password123',
    });

    expect(pub.success).toBe(true);
    expect(srv.success).toBe(true);

    const status = getIntegrationStatus({
      NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefg.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'supabase-anon-test-token-123456',
      SUPABASE_SERVICE_ROLE_KEY: 'supabase-service-test-token-123456',
      GEMINI_API_KEY: 'gemini-api-test-token-123456',
      DEMO_MODE_ENABLED: 'true',
      DEMO_STUDENT_EMAIL: 'student@wasteos.demo',
      DEMO_STUDENT_PASSWORD: 'password123',
    });

    expect(status.supabasePublicConfigured).toBe(true);
    expect(status.supabaseServiceConfigured).toBe(true);
    expect(status.geminiConfigured).toBe(true);
    expect(status.demoModeEnabled).toBe(true);
    expect(status.demoPersonasProvisioned).toEqual({
      student: true,
      partner: false,
      org_admin: false,
    });
    expect(status.missingForPhase1).toEqual([]);
  });
});
