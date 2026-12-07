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

import { GET as opsGet } from '@/app/api/ops/route';
import { GET as opsExportGet } from '@/app/api/ops/export/route';
import { PATCH as memberPatch } from '@/app/api/ops/members/[id]/route';
import { PATCH as orgPatch } from '@/app/api/ops/organization/route';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_ORG_ID = '22222222-2222-4222-8222-222222222222';
const MEMBERSHIP_ID = '33333333-3333-4333-8333-333333333333';

describe('Phase 4 Ops API authorization & isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests across all Ops endpoints with 401', async () => {
    mocks.getWorkspaceContext.mockResolvedValue({
      configured: true,
      authenticated: false,
      userId: null,
      memberships: [],
      activeOrganization: null,
      locations: [],
    });

    expect((await opsGet(new Request('http://127.0.0.1:3000/api/ops'))).status).toBe(401);
    expect((await opsExportGet(new Request('http://127.0.0.1:3000/api/ops/export'))).status).toBe(401);
    expect(
      (
        await memberPatch(
          new Request(`http://127.0.0.1:3000/api/ops/members/${MEMBERSHIP_ID}`, {
            method: 'PATCH',
            body: JSON.stringify({ orgId: ORG_ID, role: 'partner' }),
          }),
          { params: Promise.resolve({ id: MEMBERSHIP_ID }) }
        )
      ).status
    ).toBe(401);
    expect(
      (
        await orgPatch(
          new Request('http://127.0.0.1:3000/api/ops/organization', {
            method: 'PATCH',
            body: JSON.stringify({
              orgId: ORG_ID,
              name: 'Test',
              region: 'IN',
              industrialComposting: true,
              strictContamination: true,
            }),
          })
        )
      ).status
    ).toBe(401);
  });

  it('rejects cross-organization access and non-admin organization updates with 403', async () => {
    mocks.getWorkspaceContext.mockResolvedValue({
      configured: true,
      authenticated: true,
      userId: 'student-1',
      memberships: [
        {
          id: MEMBERSHIP_ID,
          orgId: ORG_ID,
          userId: 'student-1',
          role: 'student',
          isActive: true,
          organization: {
            id: ORG_ID,
            slug: 'greenfield',
            name: 'Greenfield',
            orgType: 'campus',
            region: 'IN',
            industrialComposting: true,
            strictContamination: true,
          },
        },
      ],
      activeMembership: {
        id: MEMBERSHIP_ID,
        orgId: ORG_ID,
        userId: 'student-1',
        role: 'student',
        isActive: true,
      },
      activeOrganization: {
        id: ORG_ID,
        slug: 'greenfield',
        name: 'Greenfield',
        orgType: 'campus',
        region: 'IN',
        industrialComposting: true,
        strictContamination: true,
      },
      locations: [],
    });

    const crossOrgRes = await opsGet(
      new Request(`http://127.0.0.1:3000/api/ops?orgId=${OTHER_ORG_ID}`)
    );
    expect(crossOrgRes.status).toBe(403);

    const nonAdminOrgPatchRes = await orgPatch(
      new Request('http://127.0.0.1:3000/api/ops/organization', {
        method: 'PATCH',
        body: JSON.stringify({
          orgId: ORG_ID,
          name: 'Hacked Org',
          region: 'IN',
          industrialComposting: false,
          strictContamination: false,
        }),
      })
    );
    expect(nonAdminOrgPatchRes.status).toBe(403);
  });
});
