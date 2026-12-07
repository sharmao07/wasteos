import { expect, test } from '@playwright/test';

test.describe('Phase 4 Waste Operations Console', () => {
  test('enforces auth boundaries on /api/ops* and renders responsive /ops lock state', async ({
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

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/ops', { waitUntil: 'networkidle' });
    await expect(
      page.getByRole('heading', { name: /Waste Operations Console/i })
    ).toBeVisible();
    await expect(page.getByText('Sign in required')).toBeVisible();

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(desktopOverflow).toBe(false);

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(mobileOverflow).toBe(false);
  });
});
