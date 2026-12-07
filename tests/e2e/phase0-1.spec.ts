import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/login', '/dashboard', '/scan', '/reloop', '/ops', '/settings'] as const;

test.describe('WasteOS Phase 0 & Phase 1 verification', () => {
  test('renders all 7 core routes cleanly without console errors or horizontal overflow', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    for (const route of ROUTES) {
      const response = await page.goto(route, { waitUntil: 'networkidle' });
      expect(response?.status(), `Expected 200 on ${route}`).toBe(200);

      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(overflow, `Unexpected horizontal overflow on ${route}`).toBe(false);
    }

    expect(consoleErrors).toEqual([]);
  });

  test('health endpoint returns integration status without leaking credential values', async ({
    request,
  }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.service).toBe('wasteos');
    expect(body.phase).toBe('phase-0-and-1');
    expect(typeof body.supabasePublicConfigured).toBe('boolean');
    expect(typeof body.supabaseServiceConfigured).toBe('boolean');
    expect(Array.isArray(body.missingForPhase1)).toBe(true);

    // Must never serialize JWTs, API keys, or raw passwords.
    const serialized = JSON.stringify(body);
    expect(serialized).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}/);
    expect(serialized).not.toMatch(/AIza[A-Za-z0-9_-]{10,}/);
  });

  test('enforces unauthenticated boundaries on settings and protected API endpoints', async ({
    page,
    request,
  }) => {
    await page.goto('/settings', { waitUntil: 'networkidle' });
    await expect(page.getByText('Sign in required')).toBeVisible();

    const profileRes = await request.patch('/api/profile', {
      data: { displayName: 'Unauthorized Edit' },
    });
    expect([401, 503]).toContain(profileRes.status());

    const locationRes = await request.post('/api/locations', {
      data: { name: 'Hall', buildingCode: 'H1' },
    });
    expect([401, 503]).toContain(locationRes.status());

    const demoRes = await request.post('/api/auth/demo', {
      data: { persona: 'org_admin' },
    });
    expect([403, 503]).toContain(demoRes.status());
  });

  test('login page renders auth form, tabs, and configuration notice safely', async ({
    page,
    request,
  }) => {
    const health = await (await request.get('/api/health')).json();
    await page.goto('/login', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Sign in to WasteOS/i })).toBeVisible();

    const signInButton = page.locator('form button[type="submit"]').first();
    if (!health.supabasePublicConfigured) {
      await expect(page.getByText('Supabase environment variables missing')).toBeVisible();
      await expect(signInButton).toBeDisabled();
    } else {
      await signInButton.click();
      await expect(page.getByText('Enter a valid email address.')).toBeVisible();
    }

    await page.getByRole('tab', { name: 'Create account' }).click();
    await expect(page.getByLabel('Display name')).toBeVisible();
  });

  test('desktop sidebar and mobile drawer navigation work cleanly', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/dashboard', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    if (isMobile) {
      await page.getByRole('button', { name: 'Open navigation' }).click();
    }

    const scanNavLink = page.locator('aside:visible nav[aria-label="Workspace navigation"] a[href="/scan"]');
    await expect(scanNavLink).toBeVisible();
    await scanNavLink.click();

    await expect(page).toHaveURL(/\/scan$/);
    await expect(page.locator('main').getByRole('heading', { name: /AI Waste Intelligence/i })).toBeVisible();
  });
});
