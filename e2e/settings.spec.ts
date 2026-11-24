import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { startFreeForm } from './start.ts';

const DEFAULTS = { weightUnit: 'kg', effortUnit: 'rir', theme: 'dark', language: 'en' };
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// Settings are per user and the e2e database is shared: every test starts and ends on the
// defaults, without a workout in progress.
async function reset(request: APIRequestContext) {
  expect((await request.patch('/api/settings', { data: DEFAULTS })).ok()).toBe(true);
  const res = await request.get('/api/workouts/active');
  const { workout } = (await res.json()) as { workout: { id: string } | null };
  if (workout) await request.delete(`/api/workouts/${workout.id}`);
}

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test.afterEach(async ({ request }) => {
  await reset(request);
});

async function choose(page: Page, legend: string, option: string) {
  await page.getByRole('group', { name: legend }).getByText(option, { exact: true }).click();
  await expect(page.getByRole('radio', { name: option, exact: true })).toBeChecked();
}

async function serverSettings(request: APIRequestContext) {
  return (await (await request.get('/api/settings')).json()) as typeof DEFAULTS;
}

test('the Settings tab shows the defaults and passes axe in both themes', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Settings' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();

  for (const option of ['Metric (kg)', 'RIR', 'Dark', 'English']) {
    await expect(page.getByRole('radio', { name: option, exact: true })).toBeChecked();
  }
  await page.getByRole('button', { name: 'About RIR and RPE' }).click();
  await expect(page.getByRole('dialog')).toContainText('Zourdos et al. (2016)');
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

  await choose(page, 'Theme', 'Light');
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
});

test('pounds and RPE: a set typed as 45 lb shows 45 again', async ({ page, request }) => {
  const exercise = `Squat ${randomUUID().slice(0, 8)}`;
  await page.goto('/settings');
  await choose(page, 'Units', 'Imperial (lb)');
  await choose(page, 'Effort', 'RPE');

  await page.goto('/');
  await startFreeForm(page);
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  await picker.getByRole('textbox', { name: 'Search or create' }).fill(exercise);
  await picker.getByRole('button', { name: `Create “${exercise}”` }).click();
  await expect(picker).toBeHidden();

  const weight = page.getByRole('textbox', { name: 'Weight (lb)' });
  await weight.fill('45');
  await weight.blur();
  await expect(weight).toHaveValue('45');
  // + on an empty RPE starts at 8, the same effort as RIR 2.
  await page.getByRole('button', { name: 'Increase RPE' }).click();
  await expect(page.getByRole('textbox', { name: 'RPE (rate of perceived exertion)' })).toHaveValue(
    '8',
  );
  await page.getByRole('button', { name: 'Log set 1' }).click();
  await expect(page.getByRole('button', { name: /^Set 1.*45 × 8.*RPE 8/ })).toBeVisible();

  // Pounds step by 5.
  await page.getByRole('button', { name: 'Increase weight' }).click();
  await expect(weight).toHaveValue('50');

  await page.reload();
  await expect(page.getByRole('button', { name: /^Set 1.*45 × 8.*RPE 8/ })).toBeVisible();

  // Stored in kg (4 decimals) and as RIR; the API is unchanged.
  await expect
    .poll(async () => {
      const res = await request.get('/api/workouts/active');
      const { workout } = (await res.json()) as {
        workout: { exercises: { sets: { weightKg: number; rir: number | null }[] }[] } | null;
      };
      return workout?.exercises[0]?.sets[0];
    })
    .toMatchObject({ weightKg: 20.4117, rir: 2 });

  // Back to kg: the same set in kg.
  await page.goto('/settings');
  await choose(page, 'Units', 'Metric (kg)');
  await choose(page, 'Effort', 'RIR');
  await page.goto('/workout');
  await expect(page.getByRole('button', { name: /^Set 1.*20\.41 × 8.*RIR 2/ })).toBeVisible();
});

test('the light theme is on the first frame, before the app runs', async ({ page }) => {
  await page.goto('/settings');
  await choose(page, 'Theme', 'Light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f7f5fa');

  // Without the app's script, only index.html's inline script can have set the theme.
  await page.route('**/*.js', (route) => route.abort());
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(247, 245, 250)');
});

test('Dutch applies at once and follows the user to another device', async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto('/settings');
  await choose(page, 'Language', 'Nederlands');

  const nav = page.getByRole('navigation', { name: 'Hoofdmenu' });
  await expect(nav.getByRole('link', { name: 'Voortgang' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Instellingen' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Instellingen' })).toBeVisible();

  // A fresh browser has nothing saved on the device: the server's settings apply.
  const other = await browser.newContext(baseURL === undefined ? {} : { baseURL });
  try {
    const fresh = await other.newPage();
    await fresh.goto('/history');
    await expect(fresh.getByRole('heading', { level: 1, name: 'Geschiedenis' })).toBeVisible();
  } finally {
    await other.close();
  }
});

test('a setting changed while Vektor is unreachable applies now and syncs later', async ({
  page,
  context,
  request,
}) => {
  await page.goto('/settings');
  await expect(page.getByRole('radio', { name: 'Dark', exact: true })).toBeChecked();

  // One route from the start, switched below (Playwright's WebKit ignores later routes).
  let serverDown = true;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );

  await choose(page, 'Theme', 'Light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByText('1 change waiting to sync.')).toBeVisible();
  expect((await serverSettings(request)).theme).toBe('dark');

  serverDown = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(async () => (await serverSettings(request)).theme).toBe('light');
  await expect(page.getByText('1 change waiting to sync.')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
