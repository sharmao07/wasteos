import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getWorkspaceContext: vi.fn(),
  createServerSupabase: vi.fn(),
  analyzeWasteImageWithGemini: vi.fn(),
  checkRateLimit: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  getWorkspaceContext: mocks.getWorkspaceContext,
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabase: mocks.createServerSupabase,
}));

vi.mock('@/lib/gemini', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/gemini')>();
  return {
    ...actual,
    analyzeWasteImageWithGemini: mocks.analyzeWasteImageWithGemini,
  };
});

vi.mock('@/lib/rate-limit', () => ({
  scanRateLimiter: {
    check: mocks.checkRateLimit,
  },
}));

import { POST as scanPost } from '@/app/api/scan/route';
import { GeminiScanError } from '@/lib/gemini';
import { SEED_ORGANIZATIONS, SEED_WASTE_RULES } from '@/lib/demo-data';
import { persistScannedItem } from '@/lib/scan-persistence';

const ORG_A = SEED_ORGANIZATIONS[0];
const VALID_JPEG = new File(
  [new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8])],
  'scan.jpg',
  { type: 'image/jpeg' }
);

describe('/api/scan security and persistence lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkRateLimit.mockReturnValue({ allowed: true, remaining: 11, retryAfterSeconds: 0 });
  });

  it('rejects unauthenticated scan requests with 401', async () => {
    mocks.getWorkspaceContext.mockResolvedValue({
      configured: true,
      authenticated: false,
      userId: null,
      memberships: [],
      activeOrganization: null,
      locations: [],
    });

    const form = new FormData();
    form.append('file', VALID_JPEG);
    const req = new Request('http://127.0.0.1:3000/api/scan', { method: 'POST', body: form });

    const res = await scanPost(req);
    expect(res.status).toBe(401);
  });

  it('rejects scan requests for organizations the user does not belong to (403)', async () => {
    mocks.getWorkspaceContext.mockResolvedValue({
      configured: true,
      authenticated: true,
      userId: 'user-1',
      memberships: [{ id: 'm1', userId: 'user-1', orgId: ORG_A.id, role: 'student', isActive: true, organization: ORG_A }],
      activeOrganization: ORG_A,
      locations: [],
    });

    const form = new FormData();
    form.append('file', VALID_JPEG);
    form.append('orgId', '11111111-1111-4111-8111-111111111102');
    const req = new Request('http://127.0.0.1:3000/api/scan', { method: 'POST', body: form });

    const res = await scanPost(req);
    expect(res.status).toBe(403);
    expect(mocks.analyzeWasteImageWithGemini).not.toHaveBeenCalled();
  });

  it('returns error without creating any database scan record when Gemini fails', async () => {
    const insertSpy = vi.fn();
    mocks.getWorkspaceContext.mockResolvedValue({
      configured: true,
      authenticated: true,
      userId: 'user-1',
      memberships: [{ id: 'm1', userId: 'user-1', orgId: ORG_A.id, role: 'student', isActive: true, organization: ORG_A }],
      activeOrganization: ORG_A,
      locations: [],
    });
    mocks.createServerSupabase.mockResolvedValue({
      from: () => ({ insert: insertSpy }),
    });
    mocks.analyzeWasteImageWithGemini.mockRejectedValue(
      new GeminiScanError('SERVICE_UNAVAILABLE', 'Upstream failed', 503)
    );

    const form = new FormData();
    form.append('file', VALID_JPEG);
    form.append('orgId', ORG_A.id);
    const req = new Request('http://127.0.0.1:3000/api/scan', { method: 'POST', body: form });

    const res = await scanPost(req);
    expect(res.status).toBe(503);
    expect(insertSpy).not.toHaveBeenCalled();
  });

  it('persists items starting at scanned and records valid status_events transitions', async () => {
    const insertedItems: Array<Record<string, unknown>> = [];
    const insertedEvents: Array<Record<string, unknown>> = [];

    const mockSupabase = {
      from: (table: string) => {
        if (table === 'locations') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: { id: 'loc-1', org_id: ORG_A.id }, error: null }),
                }),
              }),
            }),
          };
        }
        if (table === 'waste_rules') {
          return {
            select: () => ({
              or: async () => ({
                data: SEED_WASTE_RULES.map((r) => ({
                  id: r.id,
                  org_id: r.orgId,
                  material_key: r.materialKey,
                  material_label: r.materialLabel,
                  disposal_category: r.disposalCategory,
                  accepted: r.accepted,
                  reject_if_contaminated: r.rejectIfContaminated,
                  prep_instructions: r.prepInstructions,
                  special_handling: r.specialHandling ?? null,
                  source_name: r.sourceName,
                  updated_at: r.updatedAt,
                })),
                error: null,
              }),
            }),
          };
        }
        if (table === 'items') {
          return {
            insert: (row: Record<string, unknown>) => {
              insertedItems.push(row);
              return {
                select: () => ({
                  single: async () => ({ data: { id: 'item-123', current_status: 'scanned' }, error: null }),
                }),
              };
            },
          };
        }
        if (table === 'status_events') {
          return {
            insert: async (ev: Record<string, unknown>) => {
              insertedEvents.push(ev);
              return { error: null };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    };

    const result = await persistScannedItem({
      supabase: mockSupabase,
      userId: 'user-1',
      org: ORG_A,
      locationId: 'loc-1',
      detected: {
        id: 'det-1',
        label: 'PLA Cup',
        box_2d: [100, 100, 500, 400],
        materials: ['PLA'],
        materialKey: 'pla_bioplastic',
        aiCategory: 'organic_compost',
        condition: 'clean',
        confidence: 0.92,
        explanation: 'Labeled PLA cup',
        uncertain: false,
        contaminationFlags: [],
        hazards: [],
        estimatedWeightKg: 0.04,
      },
      action: 'mark_disposed',
      imagePath: `${ORG_A.id}/user-1/pic.jpg`,
      rawModel: 'gemini-4-hydrogen',
    });

    expect(result.itemId).toBe('item-123');
    expect(result.currentStatus).toBe('disposed');
    expect(insertedItems[0].current_status).toBe('scanned');
    expect(insertedItems[0].final_category).toBe('organic_compost');
    expect(insertedEvents[0]).toMatchObject({
      item_id: 'item-123',
      org_id: ORG_A.id,
      actor_id: 'user-1',
      from_status: 'scanned',
      to_status: 'disposed',
    });
  });
});
