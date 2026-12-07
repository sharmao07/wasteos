import { expect, test } from '@playwright/test';

test.describe('Public Interactive Demo Sandbox (/demo)', () => {
  test('allows visitors to try AI Scanner, ReLoop, and Operations without signing in', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'Try WasteOS' }).click();
    await expect(page).toHaveURL(/\/demo$/);

    await expect(page.getByText(/Willowbrook Campus \(Fictional\)/i)).toBeVisible();

    // 1. Scanner Demo: bounding boxes & clarification
    const aluBox = page.getByTestId('demo-bbox-sample-aluminum-can');
    await expect(aluBox).toBeVisible();
    await aluBox.click();
    await expect(aluBox).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('demo-sample-greasy-clamshell').click();
    await page.getByRole('button', { name: 'Yes, rinsed clean' }).click();

    // Persistent save prompts account creation cleanly
    await page.getByRole('button', { name: 'Save Scan to Real Organization' }).click();
    await expect(page.getByTestId('demo-auth-upsell')).toBeVisible();

    // 2. ReLoop Simulated Workflow
    await page.getByRole('tab', { name: 'ReLoop Recovery' }).click();
    await expect(page.getByText('Dell Latitude 5420 Laptop (Needs SSD)')).toBeVisible();
    await page.getByRole('button', { name: 'Simulate Claim' }).click();
    await expect(page.getByTestId('demo-notice-alert')).toBeVisible();

    // 3. Operations Simulated Analytics
    await page.getByRole('tab', { name: 'Waste Operations' }).click();
    await expect(page.getByText('Simulated Diverted (Not Real)')).toBeVisible();

    // 4. Reset Demo restores initial state
    await page.getByTestId('reset-demo-button').click();
    await expect(page.getByText('Demo sandbox reset')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });
});
