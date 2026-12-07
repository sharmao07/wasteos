import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getWorkspaceContext } from '@/lib/auth';
import { ImageValidationError, MAX_SCAN_IMAGE_BYTES, validateEvidenceFileBytes } from '@/lib/image-validation';
import { mapRpcErrorStatus } from '@/lib/reloop-service';
import { createServerSupabase } from '@/lib/supabase/server';

export const maxDuration = 30;

const VerifyPayloadSchema = z.object({
  weightVerifiedKg: z.coerce
    .number()
    .finite()
    .gt(0, 'Verified weight must be greater than 0 kg.')
    .max(10000, 'Verified weight must be under 10,000 kg.'),
  routeType: z.enum(['reuse', 'repair', 'donate', 'resale', 'recycle']),
  completionNotes: z.string().min(3, 'Add brief completion notes.').max(400),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { id: listingId } = await context.params;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data upload.' }, { status: 400 });
  }

  const parsed = VerifyPayloadSchema.safeParse({
    weightVerifiedKg: formData.get('weightVerifiedKg'),
    routeType: formData.get('routeType'),
    completionNotes: formData.get('completionNotes'),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid verification payload.' },
      { status: 400 }
    );
  }

  const evidenceFile = formData.get('evidence');
  if (!(evidenceFile instanceof File) || evidenceFile.size === 0) {
    return NextResponse.json(
      { error: 'An evidence photograph or PDF receipt is required for verified recovery.' },
      { status: 400 }
    );
  }
  if (evidenceFile.size > MAX_SCAN_IMAGE_BYTES) {
    return NextResponse.json({ error: 'Evidence file exceeds the 5 MB limit.' }, { status: 413 });
  }

  let validatedEvidence: ReturnType<typeof validateEvidenceFileBytes>;
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await evidenceFile.arrayBuffer());
    validatedEvidence = validateEvidenceFileBytes(bytes, evidenceFile.type);
  } catch (err) {
    if (err instanceof ImageValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: 'Unable to read evidence file.' }, { status: 400 });
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  const objectKey = `${listingId}/${ctx.userId}/${randomUUID()}.${validatedEvidence.ext}`;
  const { error: uploadErr } = await supabase.storage
    .from('recovery-evidence')
    .upload(objectKey, bytes, {
      contentType: validatedEvidence.mimeType,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: `Evidence upload unauthorized or failed: ${uploadErr.message}` },
      { status: 403 }
    );
  }

  const { error: rpcErr } = await supabase.rpc('verify_listing_recovery', {
    p_listing_id: listingId,
    p_weight_verified_kg: parsed.data.weightVerifiedKg,
    p_evidence_path: objectKey,
    p_completion_notes: parsed.data.completionNotes,
    p_route_type: parsed.data.routeType,
  });

  if (rpcErr) {
    // Clean up orphaned evidence upload if RPC authorization/state check rejected it
    await supabase.storage.from('recovery-evidence').remove([objectKey]).catch(() => {});
    return NextResponse.json(
      { error: rpcErr.message },
      { status: mapRpcErrorStatus(rpcErr.message) }
    );
  }

  return NextResponse.json({
    ok: true,
    status: 'recovered',
    evidencePath: objectKey,
    verifiedWeightKg: parsed.data.weightVerifiedKg,
  });
}
