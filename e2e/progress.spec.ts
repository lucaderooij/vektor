import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { announceOnline } from './online.ts';

// Future 8: the totals on the Progress tab and on their own page. They count every workout there is, also the other
// tests' (CI's devices share one database), so the rows come from a list of the test's own, except
// where the server itself is tested.

const NOW = new Date('2027-03-10T12:00:00+01:00');
const DEFAULTS = {
  weightUnit: 'kg',
  effortUnit: 'rir',
  theme: 'dark',
  language: 'en',
  totalsPeriod: 'all',
};
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.use({ timezoneId: 'Europe/Amsterdam' });

interface Row {
  id: string;
  startedAt: string;
  endedAt: string;
  timezone: string;
  routineId: string | null;
  routineName: string | null;
  exerciseCount: number;
  setCount: number;
  exerciseIds: string[];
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
  const res = await request.get('/api/workouts/rows');
  return ((await res.json()) as { workouts: Row[] }).workouts;
}

const row = (startedAt: string, minutes: number, volumeKg: number): Row => ({
  id: randomUUID(),
  startedAt,
  endedAt: new Date(Date.parse(startedAt) + minutes * 60_000).toISOString(),
  timezone: 'Europe/Amsterdam',
  routineId: null,
  routineName: null,
  exerciseCount: 1,
  setCount: 1,
  exerciseIds: [],
  volumeKg,
});

/** 5 in all: 4 in 2027, 3 in the 30 days until 10 March (from 9 February), 1 in March. */
const ROWS = [
  row('2025-02-03T17:00:00Z', 45, 4200),
  // 1 January 2027, 00:30 in Amsterdam.
  row('2026-12-31T23:30:00Z', 30, 500),
  // 9 February, 00:30 in Amsterdam.
  row('2027-02-08T23:30:00Z', 60, 1000.4),
  row('2027-02-28T17:00:00Z', 3700, 100_500),
  // 1 March, 00:10 in Amsterdam.
  row('2027-02-28T23:10:00Z', 50, 12_600),
];

/**
 * Answers the totals with these rows, whatever the server has. For one page load per tab:
 * Playwright's WebKit stops intercepting requests after a reload.
 */
async function withRows(page: Page, rows: Row[]) {
  await page
    .context()
    .route('**/api/workouts/rows', (route) => route.fulfill({ json: { workouts: rows } }));
  await page.clock.install({ time: NOW });
}

const period = (page: Page, name: string) => page.getByRole('radio', { name });
/** The figures on the totals page, as they are spoken. */
const figures = (page: Page) => page.locator('main section').getByRole('listitem');
/** The totals on Progress, as they are shown. */
const shown = (page: Page, name: RegExp) => page.getByRole('main').getByRole('region', { name });
/** The link that they are, with the figures as they are spoken. */
const metrics = (page: Page) => page.getByRole('main').getByRole('link', { name: /^Totals · / });
const tab = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name, exact: true });

async function choose(page: Page, name: string) {
  await page.locator('label').filter({ hasText: name }).click();
  await expect(period(page, name)).toBeChecked();
}

async function expectFigures(
  page: Page,
  time: string,
  workouts: string,
  volume: string,
  average: string,
) {
  await expect(figures(page)).toContainText([
    `Time: ${time}`,
    `Workouts: ${workouts}`,
    `Volume: ${volume}`,
    `Average volume per session: ${average}`,
  ]);
}

async function expectMetrics(
  page: Page,
  name: string,
  time: string,
  workouts: string,
  volume: string,
  average: string,
) {
  await expect(metrics(page)).toHaveAccessibleName(
    `Totals · ${name} Time: ${time}. Workouts: ${workouts}. Volume: ${volume}. Avg. volume: ${average}.`,
  );
}

async function expectPeriodOnServer(request: APIRequestContext, totalsPeriod: string) {
  await expect
    .poll(
      async () =>
        ((await (await request.get('/api/settings')).json()) as { totalsPeriod: string })
          .totalsPeriod,
      { timeout: 20_000 },
    )
    .toBe(totalsPeriod);
}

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

/** The same, completed. */
async function doneOnServer(request: APIRequestContext) {
  const id = await startOnServer(request);
  await request.patch(`/api/workouts/${id}`, { data: { endedAt: new Date().toISOString() } });
  return id;
}

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

test('shows the four metrics beside each other, and opens their page', async ({ page }) => {
  await withRows(page, ROWS);
  await page.setViewportSize({ width: 402, height: 874 });
  await page.goto('/');
  await tab(page, 'Progress').click();

  await expect(page).toHaveURL(/\/progress$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Progress' })).toBeVisible();
  await expectMetrics(page, 'All time', '64 h', '5', '118800 kg', '23760 kg');
  // From 100 000 in thousands, on the screen.
  await expect(shown(page, /^Totals · /)).toContainText('119k kg');
  await expect(shown(page, /^Totals · /)).not.toContainText('118\u00a0800');
  const boxes = await Promise.all(
    ['Time', 'Workouts', 'Volume', 'Avg. volume'].map((title) =>
      shown(page, /^Totals · /)
        .getByText(title, { exact: true })
        .boundingBox(),
    ),
  );
  expect(new Set(boxes.map((box) => box?.y)).size).toBe(1);

  await metrics(page).click();
  await expect(page).toHaveURL(/\/totals$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Totals' })).toBeVisible();
  await expect(tab(page, 'Progress')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(5);
  await expect(page.getByRole('navigation').locator('a[href="/totals"]')).toHaveCount(0);
  // Exact here.
  await expect(page.getByText('118\u00a0800')).toBeVisible();

  await page.getByRole('main').getByRole('link', { name: 'Progress' }).click();
  await expect(page).toHaveURL(/\/progress$/);
});

test('adds up every period, and Progress shows the one chosen', async ({
  page,
  context,
  request,
}) => {
  await doneOnServer(request);
  await withRows(page, ROWS);
  await page.goto('/totals');

  await expect(period(page, 'All time')).toBeChecked();
  await expect(page.getByRole('region', { name: 'Since 3 February 2025' })).toBeVisible();
  await expectFigures(page, '64 h 45 min', '5', '118800 kg', '23760 kg');

  await choose(page, 'Year');
  await expect(page.getByRole('region', { name: '2027', exact: true })).toBeVisible();
  await expectFigures(page, '64 h 0 min', '4', '114600 kg', '28650 kg');

  await choose(page, 'Month');
  await expect(page.getByRole('region', { name: 'March 2027' })).toBeVisible();
  await expectFigures(page, '50 min', '1', '12600 kg', '12600 kg');
  await tab(page, 'Progress').click();
  await expectMetrics(page, 'March 2027', '50 min', '1', '12600 kg', '12600 kg');
  await expectPeriodOnServer(request, 'month');

  await metrics(page).click();
  await choose(page, 'Last 30 days');
  await expect(
    page.getByRole('region', { name: /^9 February\s*–\s*10 March 2027$/ }),
  ).toBeVisible();
  await expectFigures(page, '63 h 30 min', '3', '114100 kg', '38033 kg');
  await expectPeriodOnServer(request, 'days30');

  await tab(page, 'Progress').click();
  await expectMetrics(page, 'Last 30 days', '63 h', '3', '114100 kg', '38033 kg');

  // It is still the one when the app is opened again. Playwright's WebKit may let the totals
  // through to the server there, so only the period is checked, and the server has a workout.
  await page.close();
  const app = await context.newPage();
  // Later than before: what was saved must not be from its future.
  await app.clock.install({ time: new Date(NOW.getTime() + 60_000) });
  await app.goto('/progress');
  await expect(metrics(app)).toContainText('Totals · Last 30 days');
});

test('follows the month while the app stays open', async ({ page, request }) => {
  await request.patch('/api/settings', { data: { totalsPeriod: 'month' } });
  await withRows(page, ROWS);
  await page.goto('/totals');
  await expectFigures(page, '50 min', '1', '12600 kg', '12600 kg');

  await page.clock.fastForward(22 * 24 * 3_600_000);
  await expect(page.getByRole('region', { name: 'April 2027' })).toBeVisible();
  await expectFigures(page, '0 min', '0', '0 kg', '–');
  await tab(page, 'Progress').click();
  await expectMetrics(page, 'April 2027', '0 min', '0', '0 kg', '–');
});

test('a date range is analysed, and never shown on Progress', async ({ page, request }) => {
  await request.patch('/api/settings', { data: { totalsPeriod: 'month' } });
  await withRows(page, ROWS);
  await page.goto('/totals');
  const from = page.getByLabel('From');
  const to = page.getByLabel('To', { exact: true });
  await expect(from).toHaveCount(0);

  // It starts as what was shown.
  await choose(page, 'Date range');
  await expect(from).toHaveValue('2027-03-01');
  await expect(to).toHaveValue('2027-03-10');
  await expectFigures(page, '50 min', '1', '12600 kg', '12600 kg');

  // Both days count.
  await from.fill('2027-02-09');
  await to.fill('2027-02-28');
  await expect(page.getByRole('region', { name: /^9\s*–\s*28 February 2027$/ })).toBeVisible();
  await expectFigures(page, '62 h 40 min', '2', '101500 kg', '50750 kg');
  await from.fill('2027-02-10');
  await to.fill('2027-02-27');
  await expectFigures(page, '0 min', '0', '0 kg', '–');

  await to.fill('2027-02-01');
  await expect(page.getByRole('alert')).toHaveText('The end date is before the start date.');
  await expect(to).toHaveAttribute('aria-invalid', 'true');
  await expectFigures(page, '–', '–', '–', '–');
  await expectAccessible(page);
  await to.fill('');
  await expect(page.getByRole('alert')).toHaveText('Enter dates from 2000 to 2100.');
  await expectFigures(page, '–', '–', '–', '–');
  await to.fill('2027-02-28');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expectFigures(page, '61 h 40 min', '1', '100500 kg', '100500 kg');

  // A period leaves it, also the one that was saved all along.
  await choose(page, 'Month');
  await expect(from).toHaveCount(0);
  await expectFigures(page, '50 min', '1', '12600 kg', '12600 kg');
  await choose(page, 'Date range');
  await expect(from).toHaveValue('2027-03-01');
  await from.fill('2027-02-09');
  await expectFigures(page, '63 h 30 min', '3', '114100 kg', '38033 kg');

  await tab(page, 'Progress').click();
  await expectMetrics(page, 'March 2027', '50 min', '1', '12600 kg', '12600 kg');
  await metrics(page).click();
  await expect(period(page, 'Month')).toBeChecked();
  await expect(from).toHaveCount(0);
  await expectPeriodOnServer(request, 'month');
});

test('the period is chosen with the server unreachable, and syncs', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60_000);
  await doneOnServer(request);
  // One route from the start, switched below (Playwright's WebKit ignores later routes).
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  // Saved on the device at most a second after a change.
  await page.waitForTimeout(1500);

  serverDown = true;
  await tab(page, 'Progress').click();
  await metrics(page).click();
  await choose(page, 'Year');
  await tab(page, 'Progress').click();
  await expect(metrics(page)).toContainText(/Totals · \d{4}/);
  await expectPeriodOnServer(request, 'all');
  // A new tab rather than a reload, as in offline.spec.ts (Playwright's WebKit).
  await page.waitForTimeout(1500);
  await page.close();
  const app = await context.newPage();
  await app.goto('/progress');
  await expect(metrics(app)).toContainText(/Totals · \d{4}/);

  serverDown = false;
  await announceOnline(app);
  await expectPeriodOnServer(request, 'year');
  await expect(app.getByText(/waiting to sync/)).toHaveCount(0);
  await expect(metrics(app)).toContainText(/Totals · \d{4}/);
});

for (const path of ['/progress', '/totals']) {
  test(`${path} says so when nothing was completed yet`, async ({ page }) => {
    await withRows(page, []);
    await page.goto(path);

    await expect(page.getByRole('heading', { name: 'No totals yet' })).toBeVisible();
    await expect(figures(page)).toHaveCount(0);
    await expect(metrics(page)).toHaveCount(0);
    await expect(period(page, 'Year')).toHaveCount(0);
    await expectAccessible(page);
  });

  test(`${path} says so when the totals couldn't be loaded`, async ({ page }) => {
    await page.route('**/api/workouts/rows', (route) =>
      route.fulfill({
        status: 400,
        json: { error: { code: 'invalid_input', message: 'No.' } },
      }),
    );
    await page.goto(path);

    await expect(page.getByText("The totals couldn't be loaded.")).toBeVisible();
    await expect(figures(page)).toHaveCount(0);
    await expect(metrics(page)).toHaveCount(0);
  });
}

test('in pounds and in Dutch', async ({ page, request }) => {
  await request.patch('/api/settings', { data: { weightUnit: 'lb', language: 'nl' } });
  await withRows(page, ROWS);
  await page.goto('/progress');

  await expect(page.getByRole('heading', { level: 1, name: 'Voortgang' })).toBeVisible();
  const totalen = page.getByRole('main').getByRole('link', { name: /^Totalen · Alles / });
  await expect(totalen).toHaveAccessibleName(
    /Tijd: 64 u\. Trainingen: 5\. Volume: 261910 lb\. Gem\. volume: 52382 lb\.$/,
  );
  await expect(shown(page, /^Totalen · /)).toContainText('262k lb');
  await totalen.click();
  await expect(page.getByRole('region', { name: 'Sinds 3 februari 2025' })).toBeVisible();
  await expect(figures(page)).toContainText([
    'Tijd: 64 u 45 min',
    'Trainingen: 5',
    'Volume: 261910 lb',
    'Gemiddeld volume per sessie: 52382 lb',
  ]);
  await choose(page, 'Laatste 30 dagen');
  await expect(figures(page).nth(1)).toContainText('Trainingen: 3');
});

test('counts a workout finished and one deleted with the server unreachable, once', async ({
  page,
  context,
  request,
  browserName,
}) => {
  test.setTimeout(60_000);
  const old = await doneOnServer(request);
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
  const openTotals = async (app: Page) => {
    await tab(app, 'Progress').click();
    await metrics(app).click();
  };
  const expectTotals = async (app: Page, workouts: number, volume: number) => {
    await expect(figures(app)).toContainText([
      'Time',
      `Workouts: ${String(workouts)}`,
      `Volume: ${String(volume)} kg`,
      `Average volume per session: ${String(Math.round(volume / workouts))} kg`,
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
  await app.goto('/totals');
  // The one in progress doesn't count.
  await expectTotals(app, before.length, volumeOf(before));

  await tab(app, 'Home').click();
  await app.getByRole('button', { name: 'Resume workout' }).click();
  await app.getByRole('button', { name: 'Finish workout' }).click();
  await expect(app).toHaveURL(/:\d+\/$/);
  await openTotals(app);
  await expectTotals(app, before.length + 1, volumeOf(before) + 1280);

  await app.goto(`/workouts/${old}`);
  await app.getByRole('button', { name: 'Delete workout' }).click();
  await app.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(app).toHaveURL(/\/history$/);
  await openTotals(app);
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
    for (const path of ['/progress', '/totals']) {
      if (path === '/totals') {
        await page
          .getByRole('main')
          .getByRole('link', { name: /^Totalen/ })
          .click();
        await choose(page, 'Datumbereik');
      }
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByText(/987\u00a0654/).first()).toBeVisible();
      await expectAccessible(page);

      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
      );
      const targets = page.locator(
        'main a, main label:has(input[type=radio]), main input[type=date]',
      );
      expect(await targets.count()).toBeGreaterThan(0);
      for (const target of await targets.all()) {
        const box = await target.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
        expect(box?.width).toBeGreaterThanOrEqual(44);
      }
    }
  });
}

for (const [language, widths] of [
  ['nl', [320, 339, 340, 359, 360, 399, 400, 480, 767]],
  ['en', [402]],
] as const) {
  test(`five tabs keep apart on every phone (${language})`, async ({ page, request }) => {
    await request.patch('/api/settings', { data: { language } });
    await page.setViewportSize({ width: widths[0], height: 700 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(tab(page, language === 'nl' ? 'Voortgang' : 'Progress')).toBeVisible();

    for (const width of widths) {
      const at = `${String(width)} px`;
      await page.setViewportSize({ width, height: 700 });
      await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
      const links = page.getByRole('navigation').getByRole('link');
      const tabs = await links.evaluateAll((all) =>
        all.map((link) => {
          const range = document.createRange();
          range.selectNodeContents(link);
          const { left, right } = range.getBoundingClientRect();
          return { left, right, width: link.getBoundingClientRect().width };
        }),
      );
      expect(tabs, at).toHaveLength(5);
      for (const [n, one] of tabs.entries()) {
        expect(one.left - (tabs[n - 1]?.right ?? 0), at).toBeGreaterThanOrEqual(n === 0 ? 2 : 3.5);
        expect(one.width, at).toBeGreaterThanOrEqual(44);
      }
      expect(tabs.at(-1)?.right, at).toBeLessThanOrEqual(width - 1.5);
    }
  });
}
