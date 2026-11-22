import { expect, test } from '@playwright/test';

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

test('the web app manifest describes an installable Vektor', async ({ page, request }) => {
  await page.goto('/workouts');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();

  const response = await request.get(href ?? '');
  expect(response.ok()).toBe(true);
  const manifest = (await response.json()) as {
    name: string;
    short_name: string;
    display: string;
    start_url: string;
    theme_color: string;
    background_color: string;
    icons: ManifestIcon[];
  };

  expect(manifest).toMatchObject({
    name: 'Vektor',
    short_name: 'Vektor',
    display: 'standalone',
    start_url: '/',
    theme_color: '#0d0a12',
    background_color: '#0d0a12',
  });
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(
    expect.arrayContaining(['192x192', '512x512']),
  );
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  for (const icon of manifest.icons) {
    const image = await request.get(icon.src);
    expect(image.ok(), icon.src).toBe(true);
    expect(image.headers()['content-type']).toBe('image/png');
  }
});

test('the iPhone home-screen icon and status bar are set', async ({ page }) => {
  await page.goto('/workouts');

  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    'href',
    '/apple-touch-icon.png',
  );
  await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute(
    'content',
    'black-translucent',
  );
});

test.describe('offline', () => {
  // Playwright's WebKit does not run service workers; the iPhone is checked by hand (step 4).
  test.skip(({ browserName }) => browserName === 'webkit', 'Service workers need Chromium here');

  test('the installed shell opens offline and says so', async ({ page, context }) => {
    await page.goto('/workouts');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // The page must be controlled by the service worker before going offline.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Workouts' })).toBeVisible();

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByRole('heading', { level: 1, name: 'Workouts' })).toBeVisible();
    await expect(page.getByText("You're offline.")).toBeVisible();

    await context.setOffline(false);
    await expect(page.getByText("You're offline.")).toBeHidden();
  });

  test('API requests are never answered from the cache', async ({ page, context }) => {
    await page.goto('/workouts');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await context.setOffline(true);

    const status = await page.evaluate(async () => {
      try {
        return (await fetch('/api/health')).status;
      } catch {
        return 'network-error';
      }
    });

    expect(status).toBe('network-error');
  });
});

test('when the server cannot be reached the shell says so', async ({ page }) => {
  await page.route('**/api/health', (route) => route.abort('connectionrefused'));

  await page.goto('/workouts');

  await expect(page.getByText("Can't reach Vektor.")).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Workouts' })).toBeVisible();
});

test('the iOS install hint shows on iPhone only and stays dismissed', async ({
  page,
  browserName,
  isMobile,
}) => {
  await page.goto('/workouts');
  const hint = page.getByRole('region', { name: 'Install Vektor' });

  if (browserName !== 'webkit' || !isMobile) {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(hint).toHaveCount(0);
    return;
  }

  await expect(hint).toBeVisible();
  await expect(hint).toContainText('Add to Home Screen');

  await hint.getByRole('button', { name: 'Dismiss' }).click();
  await expect(hint).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(hint).toHaveCount(0);
});
