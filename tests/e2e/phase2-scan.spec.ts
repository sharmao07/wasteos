import { expect, test } from '@playwright/test';

test.describe('Phase 2 AI Waste Intelligence Scanner', () => {
  test('enforces authentication on all Phase 2 scan API endpoints', async ({ request }) => {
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
  });

  test('renders multi-object bounding boxes, bidirectional selection, and rule clarifications responsively', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/scan', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /AI Waste Intelligence/i })).toBeVisible();

    // Load bundled 3-object campus sample
    await page.getByTestId('sample-card-campus-multi-stream').click();
    await page.getByTestId('preview-sample-button').click();

    await expect(page.getByText('Sample Demo Data')).toBeVisible();
    await expect(page.getByText('3 objects')).toBeVisible();

    // All 3 bounding boxes and cards appear
    const box1 = page.getByTestId('bbox-sample-pla-cup');
    const box2 = page.getByTestId('bbox-sample-aluminum-can');
    const box3 = page.getByTestId('bbox-sample-cardboard-box');
    await expect(box1).toBeVisible();
    await expect(box2).toBeVisible();
    await expect(box3).toBeVisible();

    // Verify bounding boxes stay aligned inside overlay container bounds on mobile and desktop
    const containerRect = await page.getByTestId('scan-overlay-container').boundingBox();
    const box2Rect = await box2.boundingBox();
    expect(containerRect).not.toBeNull();
    expect(box2Rect).not.toBeNull();
    expect(box2Rect!.x).toBeGreaterThanOrEqual(containerRect!.x - 1);
    expect(box2Rect!.y).toBeGreaterThanOrEqual(containerRect!.y - 1);
    expect(box2Rect!.x + box2Rect!.width).toBeLessThanOrEqual(containerRect!.x + containerRect!.width + 1);
    expect(box2Rect!.y + box2Rect!.height).toBeLessThanOrEqual(containerRect!.y + containerRect!.height + 1);

    // Click bounding box #2 -> selects box #2
    await box2.click();
    await expect(box2).toHaveAttribute('aria-pressed', 'true');

    // Click result card #3 -> highlights bounding box #3
    await page.getByTestId('result-card-sample-cardboard-box').click();
    await expect(box3).toHaveAttribute('aria-pressed', 'true');
    await expect(box2).toHaveAttribute('aria-pressed', 'false');

    // Test contaminated clamshell rinse clarification flow
    await page.getByTestId('sample-card-greasy-clamshell').click();
    await page.getByTestId('preview-sample-button').click();
    await expect(page.getByText('Requires clarification').first()).toBeVisible();
    await expect(page.getByText('Manual review needed').first()).toBeVisible();

    await page.getByRole('button', { name: 'Yes, rinsed clean' }).click();
    await expect(page.getByTestId('result-card-sample-pet-clamshell').getByText('Accepted')).toBeVisible();
    await expect(
      page.getByTestId('result-card-sample-pet-clamshell').getByText('recyclable')
    ).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });
});
