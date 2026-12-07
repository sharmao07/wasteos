import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getWorkspaceContext } from '@/lib/auth';
import { ImageValidationError, MAX_SCAN_IMAGE_BYTES, mimeToExtension, validateScanImageBytes } from '@/lib/image-validation';
import { persistScannedItem } from '@/lib/scan-persistence';
import { ClientDetectedItemSchema, validateAndClampBox } from '@/lib/scan-schema';
import { createServerSupabase } from '@/lib/supabase/server';

export const maxDuration = 30;

const SaveScanPayloadSchema = z.object({
  orgId: z.string().uuid('Invalid organization ID.'),
  locationId: z.string().uuid('Invalid location ID.').nullable().optional(),
  item: ClientDetectedItemSchema,
  clarifications: z
    .object({
      isCleanAfterRinse: z.boolean().optional(),
      powersOn: z.boolean().optional(),
    })
    .optional(),
  action: z.enum(['save_scanned', 'mark_disposed', 'flag_review']).default('save_scanned'),
  rawModel: z.string().max(80).optional(),
});

export async function POST(req: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx.authenticated || !ctx.userId) {
    return NextResponse.json({ error: 'Authentication required to save scans.' }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data payload.' }, { status: 400 });
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(String(formData.get('payload') ?? ''));
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload field.' }, { status: 400 });
  }

  const parsed = SaveScanPayloadSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid save scan request.' },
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

  let clampedBox: [number, number, number, number];
  try {
    clampedBox = validateAndClampBox(parsed.data.item.box_2d);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid bounding box.' },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase unavailable.' }, { status: 503 });
  }

  let imagePath: string | null = null;
  const fileEntry = formData.get('file');
  if (fileEntry instanceof File && fileEntry.size > 0) {
    if (fileEntry.size > MAX_SCAN_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Image file exceeds the 5 MB limit.' }, { status: 413 });
    }
    try {
      const bytes = new Uint8Array(await fileEntry.arrayBuffer());
      const validated = validateScanImageBytes(bytes, fileEntry.type);
      const ext = mimeToExtension(validated.mimeType);
      const objectKey = `${membership.orgId}/${ctx.userId}/${randomUUID()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('waste-scans')
        .upload(objectKey, bytes, {
          contentType: validated.mimeType,
          upsert: false,
        });

      if (uploadErr) {
        return NextResponse.json(
          { error: `Private image upload failed: ${uploadErr.message}` },
          { status: 400 }
        );
      }

      imagePath = objectKey;
    } catch (err) {
      if (err instanceof ImageValidationError) {
        return NextResponse.json({ error: err.message }, { status: err.statusCode });
      }
      return NextResponse.json({ error: 'Invalid uploaded image.' }, { status: 400 });
    }
  }

  try {
    const saved = await persistScannedItem({
      supabase,
      userId: ctx.userId,
      org: membership.organization,
      locationId: parsed.data.locationId ?? null,
      detected: {
        ...parsed.data.item,
        box_2d: clampedBox,
      },
      clarifications: parsed.data.clarifications,
      action: parsed.data.action,
      imagePath,
      rawModel: parsed.data.rawModel,
    });

    return NextResponse.json(
      {
        ok: true,
        itemId: saved.itemId,
        currentStatus: saved.currentStatus,
        imagePath,
        decision: saved.decision,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to persist scan record.' },
      { status: 400 }
    );
  }
}
