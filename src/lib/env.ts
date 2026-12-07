import { z } from 'zod';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_MAX_DETECTED_OBJECTS = 8;

const PublicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(10).optional(),
});

const ServerEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(10).optional(),
  GEMINI_API_KEY: z.string().min(10).optional(),
  GEMINI_MODEL: z.string().min(3).optional(),
  GEMINI_MAX_OBJECTS: z.coerce.number().int().min(1).max(20).optional(),
  DEMO_MODE_ENABLED: z.enum(['true', 'false']).optional(),
  DEMO_STUDENT_EMAIL: z.string().email().optional(),
  DEMO_STUDENT_PASSWORD: z.string().min(6).optional(),
  DEMO_PARTNER_EMAIL: z.string().email().optional(),
  DEMO_PARTNER_PASSWORD: z.string().min(6).optional(),
  DEMO_ADMIN_EMAIL: z.string().email().optional(),
  DEMO_ADMIN_PASSWORD: z.string().min(6).optional(),
});

function nonEmpty(val: string | undefined): string | undefined {
  if (!val) return undefined;
  const trimmed = val.trim();
  if (!trimmed || trimmed.startsWith('your-') || trimmed.includes('your-project-ref')) {
    return undefined;
  }
  return trimmed;
}

export function validatePublicEnv(source: Record<string, string | undefined> = process.env) {
  return PublicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: nonEmpty(source.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: nonEmpty(source.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  });
}

export function validateServerEnv(source: Record<string, string | undefined> = process.env) {
  if (typeof window !== 'undefined') {
    throw new Error('validateServerEnv must never be called from browser code');
  }

  return ServerEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: nonEmpty(source.SUPABASE_SERVICE_ROLE_KEY),
    GEMINI_API_KEY: nonEmpty(source.GEMINI_API_KEY),
    GEMINI_MODEL: nonEmpty(source.GEMINI_MODEL) ?? DEFAULT_GEMINI_MODEL,
    GEMINI_MAX_OBJECTS: nonEmpty(source.GEMINI_MAX_OBJECTS) ?? DEFAULT_MAX_DETECTED_OBJECTS,
    DEMO_MODE_ENABLED: source.DEMO_MODE_ENABLED === 'true' ? 'true' : 'false',
    DEMO_STUDENT_EMAIL: nonEmpty(source.DEMO_STUDENT_EMAIL),
    DEMO_STUDENT_PASSWORD: nonEmpty(source.DEMO_STUDENT_PASSWORD),
    DEMO_PARTNER_EMAIL: nonEmpty(source.DEMO_PARTNER_EMAIL),
    DEMO_PARTNER_PASSWORD: nonEmpty(source.DEMO_PARTNER_PASSWORD),
    DEMO_ADMIN_EMAIL: nonEmpty(source.DEMO_ADMIN_EMAIL),
    DEMO_ADMIN_PASSWORD: nonEmpty(source.DEMO_ADMIN_PASSWORD),
  });
}

export function getGeminiServerConfig(
  source: Record<string, string | undefined> = process.env
): { apiKey: string | undefined; model: string; maxObjects: number } {
  const srv = validateServerEnv(source);
  if (!srv.success) {
    return {
      apiKey: undefined,
      model: DEFAULT_GEMINI_MODEL,
      maxObjects: DEFAULT_MAX_DETECTED_OBJECTS,
    };
  }
  return {
    apiKey: srv.data.GEMINI_API_KEY,
    model: srv.data.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL,
    maxObjects: srv.data.GEMINI_MAX_OBJECTS ?? DEFAULT_MAX_DETECTED_OBJECTS,
  };
}

export interface IntegrationStatus {
  supabasePublicConfigured: boolean;
  supabaseServiceConfigured: boolean;
  geminiConfigured: boolean;
  geminiModel: string;
  maxDetectedObjects: number;
  demoModeEnabled: boolean;
  demoPersonasProvisioned: {
    student: boolean;
    partner: boolean;
    org_admin: boolean;
  };
  missingForPhase1: string[];
}

export function getIntegrationStatus(
  source: Record<string, string | undefined> = process.env
): IntegrationStatus {
  const pub = validatePublicEnv(source);
  const srv = validateServerEnv(source);

  const pubData = pub.success ? pub.data : {};
  const srvData = srv.success ? srv.data : {};

  const supabasePublicConfigured = Boolean(
    pubData.NEXT_PUBLIC_SUPABASE_URL && pubData.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const supabaseServiceConfigured = Boolean(srvData.SUPABASE_SERVICE_ROLE_KEY);
  const geminiConfigured = Boolean(srvData.GEMINI_API_KEY);
  const geminiModel = srvData.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL;
  const maxDetectedObjects = srvData.GEMINI_MAX_OBJECTS ?? DEFAULT_MAX_DETECTED_OBJECTS;
  const demoModeEnabled = srvData.DEMO_MODE_ENABLED === 'true';

  const demoPersonasProvisioned = {
    student: Boolean(srvData.DEMO_STUDENT_EMAIL && srvData.DEMO_STUDENT_PASSWORD),
    partner: Boolean(srvData.DEMO_PARTNER_EMAIL && srvData.DEMO_PARTNER_PASSWORD),
    org_admin: Boolean(srvData.DEMO_ADMIN_EMAIL && srvData.DEMO_ADMIN_PASSWORD),
  };

  const missingForPhase1: string[] = [];
  if (!pubData.NEXT_PUBLIC_SUPABASE_URL) missingForPhase1.push('NEXT_PUBLIC_SUPABASE_URL');
  if (!pubData.NEXT_PUBLIC_SUPABASE_ANON_KEY) missingForPhase1.push('NEXT_PUBLIC_SUPABASE_ANON_KEY');

  return {
    supabasePublicConfigured,
    supabaseServiceConfigured,
    geminiConfigured,
    geminiModel,
    maxDetectedObjects,
    demoModeEnabled,
    demoPersonasProvisioned,
    missingForPhase1,
  };
}
