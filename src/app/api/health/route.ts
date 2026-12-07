import { NextResponse } from 'next/server';
import { getIntegrationStatus } from '@/lib/env';

export async function GET() {
  const integration = getIntegrationStatus();
  return NextResponse.json({
    ok: true,
    service: 'wasteos',
    phase: 'phase-0-and-1',
    supabasePublicConfigured: integration.supabasePublicConfigured,
    supabaseServiceConfigured: integration.supabaseServiceConfigured,
    geminiConfigured: integration.geminiConfigured,
    geminiModel: integration.geminiModel,
    demoModeEnabled: integration.demoModeEnabled,
    demoPersonasProvisioned: integration.demoPersonasProvisioned,
    missingForPhase1: integration.missingForPhase1,
  });
}
