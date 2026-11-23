import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function savedTimezone(request: APIRequestContext) {
  const res = await request.get('/api/settings');
  return ((await res.json()) as { timezone: string | null }).timezone;
}

// Start from a timezone none of these devices are in, so each save is a real change.
test.beforeEach(async ({ request }) => {
  expect(
    (await request.patch('/api/settings', { data: { timezone: 'Atlantic/Azores' } })).ok(),
  ).toBe(true);
});

test.describe('in Tokyo', () => {
  test.use({ timezoneId: 'Asia/Tokyo' });

  test('the device timezone is saved quietly on load and shown in Settings', async ({
    page,
    request,
  }) => {
    await page.goto('/workouts');
    await expect.poll(() => savedTimezone(request)).toBe('Asia/Tokyo');
    await expect(page.getByText(/waiting to sync|Syncing/)).toHaveCount(0);

    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Settings' })
      .click();
    const section = page.getByRole('region', { name: 'Timezone' });
    await expect(section.getByText('Asia/Tokyo', { exact: true })).toBeVisible();
    await expect(
      section.getByText('UTC+09:00 · Set automatically from this device.'),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  });

  test('detected while Vektor is unreachable, it applies at once, silently, and syncs later', async ({
    page,
    context,
    request,
  }) => {
    // One route from the start, switched below (Playwright's WebKit ignores later routes).
    let serverDown = true;
    await context.route('**/api/**', (route) =>
      serverDown ? route.abort('connectionrefused') : route.continue(),
    );

    await page.goto('/settings');
    await expect(page.getByText("Can't reach Vektor")).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Timezone' }).getByText('Asia/Tokyo', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/waiting to sync/)).toHaveCount(0);
    expect(await savedTimezone(request)).toBe('Atlantic/Azores');

    serverDown = false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect.poll(() => savedTimezone(request), { timeout: 20_000 }).toBe('Asia/Tokyo');
  });
});

test.describe('in New York', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('the saved timezone follows the device', async ({ page, request }) => {
    await page.goto('/settings');
    await expect.poll(() => savedTimezone(request)).toBe('America/New_York');
    await expect(
      page.getByRole('region', { name: 'Timezone' }).getByText('America/New York', { exact: true }),
    ).toBeVisible();
  });
});
