import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getWorkspaceContext: vi.fn(),
  createServerSupabase: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  getWorkspaceContext: mocks.getWorkspaceContext,
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabase: mocks.createServerSupabase,
}));

import { GET as listGet, POST as createPost } from '@/app/api/reloop/listings/route';
import { POST as claimPost } from '@/app/api/reloop/listings/[id]/claim/route';
import { POST as verifyPost } from '@/app/api/reloop/listings/[id]/verify/route';

describe('Phase 3 ReLoop API authorization & validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests across ReLoop endpoints with 401', async () => {
    mocks.getWorkspaceContext.mockResolvedValue({
      configured: true,
      authenticated: false,
      userId: null,
      memberships: [],
      activeOrganization: null,
      locations: [],
    });

    expect((await listGet(new Request('http://127.0.0.1:3000/api/reloop/listings'))).status).toBe(401);
    expect(
      (
        await createPost(
          new Request('http://127.0.0.1:3000/api/reloop/listings', {
            method: 'POST',
            body: JSON.stringify({}),
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await claimPost(new Request('http://127.0.0.1:3000/api/reloop/listings/x/claim', { method: 'POST' }), {
          params: Promise.resolve({ id: 'x' }),
        })
      ).status
    ).toBe(401);
  });

  it('rejects recovery verification without evidence file or positive weight (400)', async () => {
    mocks.getWorkspaceContext.mockResolvedValue({
      configured: true,
      authenticated: true,
      userId: 'partner-1',
      memberships: [],
      activeOrganization: null,
      locations: [],
    });

    const missingEvidenceForm = new FormData();
    missingEvidenceForm.append('weightVerifiedKg', '2.5');
    missingEvidenceForm.append('routeType', 'repair');
    missingEvidenceForm.append('completionNotes', 'Repaired laptop');

    const res1 = await verifyPost(
      new Request('http://127.0.0.1:3000/api/reloop/listings/l1/verify', {
        method: 'POST',
        body: missingEvidenceForm,
      }),
      { params: Promise.resolve({ id: 'l1' }) }
    );
    expect(res1.status).toBe(400);

    const zeroWeightForm = new FormData();
    zeroWeightForm.append('weightVerifiedKg', '0');
    zeroWeightForm.append('routeType', 'repair');
    zeroWeightForm.append('completionNotes', 'Zero kg');
    zeroWeightForm.append(
      'evidence',
      new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8])], 'ev.jpg', {
        type: 'image/jpeg',
      })
    );

    const res2 = await verifyPost(
      new Request('http://127.0.0.1:3000/api/reloop/listings/l1/verify', {
        method: 'POST',
        body: zeroWeightForm,
      }),
      { params: Promise.resolve({ id: 'l1' }) }
    );
    expect(res2.status).toBe(400);
  });
});
