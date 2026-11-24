import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { announceOnline } from './online.ts';

// Future 8: the totals on the Progress tab. They count every workout there is, also the other
// tests' (CI's devices share one database), so the rows come from a list of the test's own, except
// where the server itself is tested.

const NOW = new Date('2027-03-10T12:00:00+01:00');
const DEFAULTS = { weightUnit: 'kg', effortUnit: 'rir', theme: 'dark', language: 'en' };
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.use({ timezoneId: 'Europe/Amsterdam' });

interface Row {
  id: string;
  startedAt: string;
  endedAt: string;
  timezone: string;
  volumeKg: number;
}

test.beforeEach(async ({ request }) => {
  const active = (await (await request.get('/api/workouts/active')).json()) as {
    workout: { id: string } | null;
  };
  if (active.workout) await request.delete(`/api/workouts/${active.workout.id}`);
  await request.patch('/api/settings', { data: DEFAULTS });
});

test.afterEach(async ({ request }) => {
  await request.patch('/api/settings', { data: DEFAULTS });
});

async function serverRows(request: APIRequestContext): Promise<Row[]> {
  const res = await request.get('/api/workouts/totals');
  return ((await res.json()) as { workouts: Row[] }).workouts;
}

const row = (startedAt: string, minutes: number, volumeKg: number): Row => ({
  id: randomUUID(),
  startedAt,
  endedAt: new Date(Date.parse(startedAt) + minutes * 60_000).toISOString(),
  timezone: 'Europe/Amsterdam',
  volumeKg,
});

/** 25 months, a year's end and a month's end apart: 1 in March 2027, 3 in 2027, 5 in all. */
const ROWS = [
  row('2025-02-03T17:00:00Z', 45, 4200),
  row('2026-03-10T17:00:00Z', 60, 1000.4),
  // 1 January 2027, 00:30 in Amsterdam.
  row('2026-12-31T23:30:00Z', 30, 500),
  row('2027-02-28T17:00:00Z', 3700, 1_230_000),
  // 1 March, 00:10 in Amsterdam.
  row('2027-02-28T23:10:00Z', 50, 12_600),
];

/** Answers the totals with these rows, whatever the server has. */
async function withRows(page: Page, rows: Row[]) {
  await page.route('**/api/workouts/totals', (route) =>
    route.fulfill({ json: { workouts: rows } }),
  );
  await page.clock.install({ time: NOW });
}

const period = (page: Page, name: string) => page.getByRole('radio', { name });
/** The figures, as they are spoken. */
const figures = (page: Page) => page.locator('main section').getByRole('listitem');
const tab = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name, exact: true });

async function choose(page: Page, name: string) {
  await page.locator('label').filter({ hasText: name }).click();
  await expect(period(page, name)).toBeChecked();
}

async function expectFigures(page: Page, time: string, workouts: string, volume: string) {
  await expect(figures(page)).toContainText([
    `Time: ${time}`,
    `Workouts: ${workouts}`,
    `Volume: ${volume}`,
  ]);
}

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

test('adds up all time, the year and the month', async ({ page }) => {
  await withRows(page, ROWS);
  await page.goto('/');
  await tab(page, 'Progress').click();

  await expect(page).toHaveURL(/\/progress$/);
  await expect(tab(page, 'Progress')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 1, name: 'Progress' })).toBeVisible();
  await expect(period(page, 'All time')).toBeChecked();
  await expect(page.getByRole('region', { name: 'Since 3 February 2025' })).toBeVisible();
  await expectFigures(page, '64 h 45 min', '5', '1248300 kg');
  // Its thousands apart, on the screen.
  await expect(page.getByText('1 248 300')).toBeVisible();

  await choose(page, 'Year');
  await expect(page.getByRole('region', { name: '2027' })).toBeVisible();
  await expectFigures(page, '63 h 0 min', '3', '1243100 kg');

  await choose(page, 'Month');
  await expect(page.getByRole('region', { name: 'March 2027' })).toBeVisible();
  await expectFigures(page, '50 min', '1', '12600 kg');
});

test('follows the month while the app stays open', async ({ page }) => {
  await withRows(page, ROWS);
  await page.goto('/progress');
  await choose(page, 'Month');
  await expectFigures(page, '50 min', '1', '12600 kg');

  await page.clock.fastForward(22 * 24 * 3_600_000);
  await expect(page.getByRole('region', { name: 'April 2027' })).toBeVisible();
  await expectFigures(page, '0 min', '0', '0 kg');
});

test('says so when nothing was completed yet', async ({ page }) => {
  await withRows(page, []);
  await page.goto('/progress');

  await expect(page.getByRole('heading', { name: 'No totals yet' })).toBeVisible();
  await expect(figures(page)).toHaveCount(0);
  await expectAccessible(page);
});

test("says so when the totals couldn't be loaded", async ({ page }) => {
  await page.route('**/api/workouts/totals', (route) =>
    route.fulfill({
      status: 400,
      json: { error: { code: 'invalid_input', message: 'No.' } },
    }),
  );
  await page.goto('/progress');

  await expect(page.getByText("The totals couldn't be loaded.")).toBeVisible();
  await expect(figures(page)).toHaveCount(0);
});

test('in pounds and in Dutch', async ({ page, request }) => {
  await request.patch('/api/settings', { data: { weightUnit: 'lb', language: 'nl' } });
  await withRows(page, ROWS);
  await page.goto('/progress');

  await expect(page.getByRole('heading', { level: 1, name: 'Voortgang' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Sinds 3 februari 2025' })).toBeVisible();
  await expect(figures(page)).toContainText([
    'Tijd: 64 u 45 min',
    'Trainingen: 5',
    'Volume: 2752031 lb',
  ]);
  await choose(page, 'Maand');
  await expect(page.getByRole('region', { name: 'maart 2027' })).toBeVisible();
  await expect(figures(page).nth(2)).toContainText('Volume: 27778 lb');
});

/** A workout of two sets of 80 × 8, in progress. */
async function startOnServer(request: APIRequestContext) {
  const exerciseId = randomUUID();
  const name = `Bench press ${exerciseId.slice(0, 8)}`;
  await request.post('/api/exercises', { data: { id: exerciseId, name } });
  const id = randomUUID();
  const weId = randomUUID();
  const startedAt = new Date().toISOString();
  await request.post('/api/workouts', {
    data: { id, startedAt, timezone: 'Europe/Amsterdam' },
  });
  await request.post(`/api/workouts/${id}/exercises`, { data: { id: weId, exerciseId } });
  for (let n = 0; n < 2; n++) {
    await request.post(`/api/workout-exercises/${weId}/sets`, {
      data: { id: randomUUID(), weightKg: 80, reps: 8, rir: null },
    });
  }
  return id;
}

test('counts a workout finished and one deleted with the server unreachable, once', async ({
  page,
  context,
  request,
  browserName,
}) => {
  test.setTimeout(60_000);
  const old = await startOnServer(request);
  await request.patch(`/api/workouts/${old}`, { data: { endedAt: new Date().toISOString() } });
  const current = await startOnServer(request);
  const before = await serverRows(request);
  const others = before.filter((w) => w.id !== old);
  const ids = async () => (await serverRows(request)).map((w) => w.id).sort();
  const volumeOf = (rows: Row[]) => Math.round(rows.reduce((sum, w) => sum + w.volumeKg, 0));
  expect(before.find((w) => w.id === old)?.volumeKg).toBe(1280);
  expect(before.find((w) => w.id === current)).toBeUndefined();

  // One route from the start, switched below (Playwright's WebKit ignores later routes).
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  const expectTotals = async (app: Page, workouts: number, volume: number) => {
    await expect(figures(app)).toContainText([
      'Time',
      `Workouts: ${String(workouts)}`,
      `Volume: ${String(volume)} kg`,
    ]);
  };
  // Home only: the totals come along for later.
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resume workout' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  // Saved on the device at most a second after a change.
  await page.waitForTimeout(1500);

  serverDown = true;
  // A new tab rather than a reload, as in offline.spec.ts (Playwright's WebKit).
  await page.close();
  const app = await context.newPage();
  await app.goto('/progress');
  // The one in progress doesn't count.
  await expectTotals(app, before.length, volumeOf(before));

  await tab(app, 'Workouts').click();
  await app.getByRole('button', { name: 'Resume workout' }).click();
  await app.getByRole('button', { name: 'Finish workout' }).click();
  await expect(app).toHaveURL(/\/workouts$/);
  await tab(app, 'Progress').click();
  await expectTotals(app, before.length + 1, volumeOf(before) + 1280);

  await app.goto(`/workouts/${old}`);
  await app.getByRole('button', { name: 'Delete workout' }).click();
  await app.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(app).toHaveURL(/\/workouts$/);
  await tab(app, 'Progress').click();
  await expectTotals(app, before.length, volumeOf(before));
  // There, requests may get through again by now.
  if (browserName !== 'webkit') {
    expect(await ids()).toEqual(before.map((w) => w.id).sort());
  }

  serverDown = false;
  await announceOnline(app);
  await expect.poll(ids, { timeout: 20_000 }).toEqual([...others.map((w) => w.id), current].sort());
  await expect(app.getByText(/waiting to sync/)).toHaveCount(0);
  await expectTotals(app, others.length + 1, volumeOf(others) + 1280);
});

for (const theme of ['dark', 'light']) {
  test(`is accessible in the ${theme} theme, and fits 320 px in Dutch`, async ({
    page,
    request,
  }) => {
    await request.patch('/api/settings', { data: { theme, language: 'nl' } });
    await withRows(page, [row('2027-03-01T08:00:00Z', 599_999, 987_654_321)]);
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/progress');
    await expect(figures(page)).toHaveCount(3);
    await expectAccessible(page);

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    for (const target of await page.locator('main label').all()) {
      const box = await target.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
  });
}

for (const [width, language] of [
  [320, 'nl'],
  [339, 'nl'],
  [340, 'nl'],
  [360, 'nl'],
  [399, 'nl'],
  [400, 'nl'],
  [402, 'en'],
  [480, 'nl'],
  [767, 'nl'],
] as const) {
  test(`six tabs keep apart at ${String(width)} px (${language})`, async ({ page, request }) => {
    await request.patch('/api/settings', { data: { language } });
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(tab(page, language === 'nl' ? 'Voortgang' : 'Progress')).toBeVisible();

    const links = page.getByRole('navigation').getByRole('link');
    const tabs = await links.evaluateAll((all) =>
      all.map((link) => {
        const range = document.createRange();
        range.selectNodeContents(link);
        const { left, right } = range.getBoundingClientRect();
        return { left, right, width: link.getBoundingClientRect().width };
      }),
    );
    expect(tabs).toHaveLength(6);
    for (const [n, one] of tabs.entries()) {
      expect(one.left - (tabs[n - 1]?.right ?? 0)).toBeGreaterThanOrEqual(n === 0 ? 2 : 3.5);
      expect(one.width).toBeGreaterThanOrEqual(44);
    }
    expect(tabs.at(-1)?.right).toBeLessThanOrEqual(width - 1.5);
  });
}
