import { expect, test } from '@playwright/test';

test.describe('Phase 3 ReLoop Recovery Marketplace', () => {
  test('enforces authentication on ReLoop API endpoints and pages', async ({ page, request }) => {
    const listRes = await request.get('/api/reloop/listings');
    expect(listRes.status()).toBe(401);

    const createRes = await request.post('/api/reloop/listings', { data: {} });
    expect(createRes.status()).toBe(401);

    const claimRes = await request.post('/api/reloop/listings/11111111-1111-4111-8111-111111111101/claim');
    expect(claimRes.status()).toBe(401);

    const collectRes = await request.post('/api/reloop/listings/11111111-1111-4111-8111-111111111101/collect');
    expect(collectRes.status()).toBe(401);

    const verifyRes = await request.post('/api/reloop/listings/11111111-1111-4111-8111-111111111101/verify');
    expect(verifyRes.status()).toBe(401);

    await page.goto('/reloop', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /ReLoop Recovery Marketplace/i })).toBeVisible();
    await expect(page.getByText('Sign in to access ReLoop listings')).toBeVisible();

    await page.goto('/reloop/create', { waitUntil: 'networkidle' });
    await expect(page.getByText('Sign in required')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
  });
});
