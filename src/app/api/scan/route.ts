import { NextResponse } from 'next/server';
import { getWorkspaceContext } from '@/lib/auth';
import { analyzeWasteImageWithGemini, GeminiScanError } from '@/lib/gemini';
import { ImageValidationError, MAX_SCAN_IMAGE_BYTES, validateScanImageBytes } from '@/lib/image-validation';
import { scanRateLimiter } from '@/lib/rate-limit';
import { evaluateWasteRules } from '@/lib/rules-engine';
import { fetchRulesForOrganization } from '@/lib/scan-persistence';
import { createServerSupabase } from '@/lib/supabase/server';

export const maxDuration = 60;

export async function POST(req: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required to scan waste items.' }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data upload.' }, { status: 400 });
  }

  const requestedOrgId = String(formData.get('orgId') ?? ctx.activeOrganization?.id ?? '').trim();
  const membership = ctx.memberships.find((m) => m.orgId === requestedOrgId);
  if (!membership || !membership.organization) {
    return NextResponse.json(
      { error: 'Forbidden: you do not hold an active membership in the selected organization.' },
      { status: 403 }
    );
  }

  const rate = scanRateLimiter.check(ctx.userId);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many scan requests. Please wait before scanning again.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      }
    );
  }

  const fileEntry = formData.get('file');
  if (!(fileEntry instanceof File)) {
    return NextResponse.json({ error: 'Please select an image file to scan.' }, { status: 400 });
  }
  if (fileEntry.size > MAX_SCAN_IMAGE_BYTES) {
    return NextResponse.json({ error: 'Image file exceeds the 5 MB limit.' }, { status: 413 });
  }

  let validatedImage: ReturnType<typeof validateScanImageBytes>;
  let base64Data: string;
  try {
    const arrayBuf = await fileEntry.arrayBuffer();
    const bytes = new Uint8Array(arrayBuf);
    validatedImage = validateScanImageBytes(bytes, fileEntry.type);
    base64Data = Buffer.from(bytes).toString('base64');
  } catch (err) {
    if (err instanceof ImageValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: 'Unable to read uploaded image.' }, { status: 400 });
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase client is unavailable.' }, { status: 503 });
  }

  try {
    const analysis = await analyzeWasteImageWithGemini(base64Data, validatedImage.mimeType);
    const rules = await fetchRulesForOrganization(supabase, membership.orgId);

    const decisions = analysis.items.map((item) =>
      evaluateWasteRules(item, membership.organization!, rules)
    );

    return NextResponse.json({
      ok: true,
      mode: 'gemini_live',
      model: analysis.model,
      latencyMs: analysis.latencyMs,
      orgId: membership.orgId,
      orgName: membership.organization.name,
      noObjectsDetected: decisions.length === 0,
      rulesCount: rules.length,
      decisions,
    });
  } catch (err) {
    if (err instanceof GeminiScanError) {
      console.warn('[WasteOS][Scan]', {
        code: err.code,
        statusCode: err.statusCode,
        retryable: err.retryable,
        orgId: membership.orgId,
      });
      return NextResponse.json(
        { error: err.message, code: err.code, retryable: err.retryable },
        { status: err.statusCode }
      );
    }
    console.error('[WasteOS][Scan] unexpected_error', { orgId: membership.orgId });
    return NextResponse.json(
      { error: 'Unexpected error analyzing image. No scan record was saved.' },
      { status: 500 }
    );
  }
}
