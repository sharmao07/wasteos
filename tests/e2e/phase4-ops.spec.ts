import { expect, test } from '@playwright/test';

test.describe('Phase 4 Waste Operations Console', () => {
  test('enforces auth boundaries on /api/ops* and redirects unauthenticated /ops', async ({
    page,
    request,
  }) => {
    const opsRes = await request.get('/api/ops');
    expect(opsRes.status()).toBe(401);

    const exportRes = await request.get('/api/ops/export');
    expect(exportRes.status()).toBe(401);

    const memberRes = await request.patch(
      '/api/ops/members/11111111-1111-4111-8111-111111111111',
      {
        data: {
          orgId: '11111111-1111-4111-8111-111111111111',
          role: 'org_admin',
        },
      }
    );
    expect(memberRes.status()).toBe(401);

    const orgRes = await request.patch('/api/ops/organization', {
      data: {
        orgId: '11111111-1111-4111-8111-111111111111',
        name: 'Test Org',
        region: 'IN',
        industrialComposting: true,
        strictContamination: true,
      },
    });
    expect(orgRes.status()).toBe(401);

    await page.goto('/ops', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/login\?next=%2Fops/);
  });
});
