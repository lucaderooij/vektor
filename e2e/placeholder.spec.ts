import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the placeholder page shows the app and reaches the server', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'Vektor' })).toBeVisible();
  await expect(page.getByText('Server: online')).toBeVisible();
});

test('the placeholder page has no accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Server: online')).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  expect(results.violations).toEqual([]);
});

test('a deep link loads the app shell', async ({ page }) => {
  const response = await page.goto('/some/deep/link');

  expect(response?.status()).toBe(200);
  await expect(page.locator('#root')).toBeAttached();
});

test('unknown API routes answer with a JSON 404', async ({ request }) => {
  const response = await request.get('/api/nope');

  expect(response.status()).toBe(404);
  expect(await response.json()).toMatchObject({ error: { code: 'not_found' } });
});
