import { expect, test } from '@playwright/test';

test.describe('Phase 2 AI Waste Intelligence Scanner', () => {
  test('enforces authentication on all Phase 2 scan API endpoints and redirects /scan', async ({
    page,
    request,
  }) => {
    const scanRes = await request.post('/api/scan');
    expect(scanRes.status()).toBe(401);

    const evalRes = await request.post('/api/scan/evaluate', {
      data: { orgId: '11111111-1111-4111-8111-111111111101', items: [] },
    });
    expect(evalRes.status()).toBe(401);

    const saveRes = await request.post('/api/scan/save');
    expect(saveRes.status()).toBe(401);

    const historyRes = await request.get('/api/scan/history');
    expect(historyRes.status()).toBe(401);

    await page.goto('/scan', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/login\?next=%2Fscan/);
  });
});
