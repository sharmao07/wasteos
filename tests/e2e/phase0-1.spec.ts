import { expect, test } from '@playwright/test';

const PUBLIC_ROUTES = ['/', '/demo', '/login'] as const;
const PROTECTED_ROUTES = ['/dashboard', '/scan', '/reloop', '/ops', '/settings'] as const;

test.describe('WasteOS Public, Auth & Protected Route Boundaries', () => {
  test('renders public routes cleanly without console errors or horizontal overflow', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    for (const route of PUBLIC_ROUTES) {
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
    expect(typeof body.supabasePublicConfigured).toBe('boolean');
    expect(typeof body.supabaseServiceConfigured).toBe('boolean');

    const serialized = JSON.stringify(body);
    expect(serialized).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}/);
    expect(serialized).not.toMatch(/AIza[A-Za-z0-9_-]{10,}/);
  });

  test('redirects unauthenticated visitors on protected routes to /login and blocks private APIs', async ({
    page,
    request,
  }) => {
    for (const route of PROTECTED_ROUTES) {
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(route)}`));
    }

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

  test('login page renders auth form, tabs, and password recovery safely', async ({
    page,
    request,
  }) => {
    const health = await (await request.get('/api/health')).json();
    await page.goto('/login', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Sign in to WasteOS/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Forgot password?' })).toBeVisible();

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

  test('auth confirm callback handles missing/invalid tokens safely without open redirects', async ({
    page,
  }) => {
    await page.goto('/auth/confirm', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/login\?auth_error=missing_token/);
    await expect(page.getByTestId('auth-callback-error')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Resend confirmation email' })).toBeVisible();

    await page.goto('/auth/confirm?token_hash=badtoken&type=email&next=https://evil.com', {
      waitUntil: 'networkidle',
    });
    await expect(page).toHaveURL(/\/login\?auth_error=/);
  });
});
