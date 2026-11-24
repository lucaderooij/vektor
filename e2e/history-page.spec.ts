import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { announceOnline } from './online.ts';
import { GUARD_MS, startFreeForm } from './start.ts';

// Home's list of today, and the History page with its sort and filters.

const DEFAULTS = { weightUnit: 'kg', effortUnit: 'rir', theme: 'dark', language: 'en' };
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** A Wednesday. */
const NOW = new Date('2027-03-10T11:00:00Z');
const PAGE = 30;

test.use({ timezoneId: 'Europe/Amsterdam' });

test.beforeEach(async ({ request }) => {
  const active = (await (await request.get('/api/workouts/active')).json()) as {
    workout: { id: string } | null;
  };
  if (active.workout) await request.delete(`/api/workouts/${active.workout.id}`);
  const { routines } = (await (await request.get('/api/routines')).json()) as {
    routines: { id: string }[];
  };
  for (const { id } of routines) await request.delete(`/api/routines/${id}`);
  await request.patch('/api/settings', { data: DEFAULTS });
});

test.afterEach(async ({ request }) => {
  for (const id of made) await request.delete(`/api/workouts/${id}`);
  made = [];
  await request.patch('/api/settings', { data: DEFAULTS });
});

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

function row(startedAt: string, minutes: number, volumeKg: number, more: Partial<Row> = {}): Row {
  return {
    id: randomUUID(),
    startedAt,
    endedAt: new Date(Date.parse(startedAt) + minutes * 60_000).toISOString(),
    timezone: 'Europe/Amsterdam',
    routineId: null,
    routineName: null,
    exerciseCount: 1,
    setCount: 3,
    exerciseIds: [],
    volumeKg,
    ...more,
  };
}

/**
 * Answers the rows with these, whatever the server has. For one page load per tab: Playwright's
 * WebKit stops intercepting requests after a reload.
 */
async function withRows(page: Page, rows: Row[]) {
  const sorted = [...rows].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  await page
    .context()
    .route('**/api/workouts/rows', (route) => route.fulfill({ json: { workouts: sorted } }));
  await page.clock.install({ time: NOW });
}

async function createExercise(request: APIRequestContext, name: string) {
  const id = randomUUID();
  expect((await request.post('/api/exercises', { data: { id, name } })).ok()).toBe(true);
  return id;
}

/** Among the newest 30 whatever other tests and devices left (CI's share one database). */
const justNow = () => new Date(Date.now() - 60_000).toISOString();

let made: string[] = [];

/** A completed workout of one set on the server; gone after the test. */
async function done(request: APIRequestContext, startedAt: string, weightKg = 50) {
  const id = randomUUID();
  made.push(id);
  const weId = randomUUID();
  const exerciseId = await createExercise(request, `Lift ${randomUUID().slice(0, 8)}`);
  await request.post('/api/workouts', {
    data: { id, startedAt, timezone: 'Europe/Amsterdam' },
  });
  await request.post(`/api/workouts/${id}/exercises`, { data: { id: weId, exerciseId } });
  await request.post(`/api/workout-exercises/${weId}/sets`, {
    data: { id: randomUUID(), weightKg, reps: 10, rir: null },
  });
  const endedAt = new Date(Date.parse(startedAt) + 45 * 60_000).toISOString();
  expect((await request.patch(`/api/workouts/${id}`, { data: { endedAt } })).ok()).toBe(true);
  return id;
}

const list = (page: Page) => page.getByRole('main').getByRole('list');
const links = (page: Page) => list(page).getByRole('link');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const count = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 });
const select = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true });
const workout = (page: Page, id: string) => page.locator(`a[href="/workouts/${id}"]`);
const choosePeriod = async (page: Page, name: string) => {
  await page.getByRole('group', { name: 'Period' }).getByText(name, { exact: true }).click();
};
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

async function openHistory(page: Page) {
  await page.goto('/history');
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
}

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

/** The rows in order, by the volumes they were made with. */
async function expectOrder(page: Page, rows: Row[]) {
  await expect(links(page)).toHaveCount(rows.length);
  const hrefs = await links(page).evaluateAll((all) => all.map((a) => a.getAttribute('href')));
  expect(hrefs).toEqual(rows.map((r) => `/workouts/${r.id}`));
}

test.describe('Home', () => {
  const today = (page: Page) => page.getByRole('region', { name: 'Today' });
  const atHour = (hour: number) => {
    const date = new Date();
    date.setUTCFullYear(2027, 2, 10);
    date.setUTCHours(hour, 0, 0, 0);
    return date.toISOString();
  };

  test.beforeEach(async ({ page, request }) => {
    const res = await request.get('/api/workouts/recent?from=2027-03-01T00:00:00Z');
    const { workouts } = (await res.json()) as { workouts: { id: string }[] };
    for (const { id } of workouts) await request.delete(`/api/workouts/${id}`);
    await page.clock.install({ time: NOW });
  });

  test("lists only today's sessions, at most three, those still to do first", async ({
    page,
    request,
  }) => {
    const exerciseId = await createExercise(request, `Press ${randomUUID().slice(0, 8)}`);
    const routineId = randomUUID();
    await request.post('/api/routines', { data: { id: routineId, name: 'Push day' } });
    await request.post(`/api/routines/${routineId}/exercises`, {
      data: {
        id: randomUUID(),
        exerciseId,
        sets: [{ id: randomUUID(), weightKg: 80, reps: 8, rir: null }],
      },
    });
    await request.patch(`/api/routines/${routineId}`, {
      data: { schedule: { kind: 'weekdays', days: [3] } },
    });
    const yesterday = await done(request, '2027-03-09T10:00:00.000Z');
    const first = await done(request, atHour(5));
    const fourth = await done(request, atHour(9));
    const second = await done(request, atHour(7));
    const third = await done(request, atHour(8));

    await page.goto('/');

    // Three in all: the one still to do counts too.
    await expect(today(page).getByRole('listitem')).toHaveCount(3);
    await expect(today(page).getByRole('listitem').first()).toContainText('Push day');
    const hrefs = await today(page)
      .getByRole('link')
      .evaluateAll((all) => all.map((a) => a.getAttribute('href')));
    expect(hrefs).toEqual([...[fourth, third].map((id) => `/workouts/${id}`), '/history']);
    // The others are in History; the week counts them all.
    await expect(page.getByRole('region', { name: 'This week' })).toContainText(
      '5 of 1 planned workouts',
    );
    await today(page).getByRole('link', { name: 'All history' }).click();
    await expect(page).toHaveURL(/\/history$/);
    for (const id of [first, second, yesterday]) await expect(workout(page, id)).toBeVisible();

    await page.getByRole('link', { name: 'Home' }).first().click();
    await expect(page).toHaveURL(/:\d+\/$/);
  });

  test('leads to History also when nothing was done today', async ({ page }) => {
    await page.goto('/');

    await expect(today(page)).toContainText('Nothing planned today.');
    const link = today(page).getByRole('link', { name: 'All history' });
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await link.click();
    await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  });

  test('a workout opened there leads back to it, also after a reload and after deleting', async ({
    page,
    request,
  }) => {
    const id = await done(request, atHour(8));
    await page.goto('/');
    await workout(page, id).click();
    await expect(button(page, 'Delete workout')).toBeVisible();
    await page.reload();
    await page.getByRole('main').getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/:\d+\/$/);

    await workout(page, id).click();
    await button(page, 'Delete workout').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(workout(page, id)).toHaveCount(0);
  });

  test('a double tap on Finish does not start the next workout', async ({ page, request }) => {
    const name = `Row ${randomUUID().slice(0, 8)}`;
    await createExercise(request, name);
    await page.goto('/');
    await startFreeForm(page);
    await button(page, 'Add exercise').click();
    const picker = page.getByRole('dialog', { name: 'Add exercise' });
    await picker.getByRole('textbox', { name: 'Search or create' }).fill(name);
    await picker.getByRole('button', { name, exact: true }).click();
    await button(page, 'Log set 1').click();
    await expect(button(page, /^Set 1[^0-9]/)).toBeVisible();

    // The second tap as soon as Home is there: wherever Start comes to lie.
    await page.evaluate(async () => {
      const find = (text: string) =>
        [...document.querySelectorAll('button')].find((b) => b.textContent === text);
      find('Finish workout')?.click();
      while (!find('Start workout') || find('Start workout')?.disabled) {
        await new Promise(requestAnimationFrame);
      }
      find('Start workout')?.click();
    });
    await page.waitForTimeout(700);
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Meant, it does.
    await startFreeForm(page);
  });
});

test.describe('sorts and filters', () => {
  const PUSH = randomUUID();
  let bench: string;
  let squat: string;
  let names: { bench: string; squat: string };
  let rows: Record<'a' | 'b' | 'c' | 'd' | 'e', Row>;

  test.beforeEach(async ({ page, request }) => {
    names = {
      bench: `Bench ${randomUUID().slice(0, 8)}`,
      squat: `Squat ${randomUUID().slice(0, 8)}`,
    };
    bench = await createExercise(request, names.bench);
    squat = await createExercise(request, names.squat);
    await request.post('/api/routines', { data: { id: PUSH, name: 'Push day' } });
    const push = { routineId: PUSH, routineName: 'Chest day' };
    rows = {
      a: row('2025-06-01T08:00:00Z', 90, 5000, { ...push, exerciseIds: [bench] }),
      b: row('2027-01-05T08:00:00Z', 45, 12_600, { exerciseIds: [bench, squat] }),
      c: row('2027-02-20T08:00:00Z', 60, 0, { routineName: 'Old arms', exerciseIds: [squat] }),
      // 10 March in Amsterdam, where the workouts and the phone are.
      d: row('2027-03-09T23:30:00Z', 45, 8000, { ...push, exerciseIds: [squat] }),
      e: row('2027-03-10T08:00:00Z', 30, 900.4, { exerciseIds: [bench] }),
    };
    await withRows(page, Object.values(rows));
  });

  test('newest first, oldest first, longest first and most volume first', async ({ page }) => {
    const { a, b, c, d, e } = rows;
    await openHistory(page);
    await expect(count(page)).toHaveText('5 workouts');
    await expectOrder(page, [e, d, c, b, a]);
    await expect(links(page).first()).toHaveText(
      /^Wed,? 10 Mar 09:00 · 1 exercise · 3 sets · 30 min$/,
    );

    await select(page, 'Sort').selectOption('Oldest first');
    await expectOrder(page, [a, b, c, d, e]);

    await select(page, 'Sort').selectOption('Longest first');
    await expectOrder(page, [a, c, d, b, e]);
    await expect(links(page).first()).toHaveText(
      /Chest day 10:00 · 1 exercise · 3 sets 1 h 30 min$/,
    );

    await select(page, 'Sort').selectOption('Most volume first');
    await expectOrder(page, [b, d, a, e, c]);
    await expect(links(page).first()).toHaveText(/45 min 12\u00a0600 kg$/);
    await expect(page).toHaveURL(/\?sort=volume$/);

    await select(page, 'Sort').selectOption('Newest first');
    await expect(page).toHaveURL(/\/history$/);
  });

  test('by period, routine and exercise, which add up and can be cleared', async ({ page }) => {
    const { a, b, c, d, e } = rows;
    await openHistory(page);
    await expect(links(page)).toHaveCount(5);
    await expect(page.getByRole('group', { name: 'Period' })).toHaveCount(0);
    await button(page, 'Filter').click();
    await expect(button(page, 'Filter')).toHaveAttribute('aria-expanded', 'true');

    await choosePeriod(page, 'Month');
    await expectOrder(page, [e, d]);
    await expect(count(page)).toHaveText('2 of 5 workouts');
    await choosePeriod(page, 'Last 30 days');
    await expectOrder(page, [e, d, c]);
    await choosePeriod(page, 'Year');
    await expectOrder(page, [e, d, c, b]);
    await choosePeriod(page, 'All time');
    await expectOrder(page, [e, d, c, b, a]);

    // By its name of now; a deleted one by the name it had.
    await expect(select(page, 'Routine').getByRole('option')).toHaveText([
      'Any',
      'Free-form workout',
      'Old arms (deleted)',
      'Push day',
    ]);
    await select(page, 'Routine').selectOption('Push day');
    await expectOrder(page, [d, a]);
    await select(page, 'Routine').selectOption('Old arms (deleted)');
    await expectOrder(page, [c]);
    await select(page, 'Routine').selectOption('Free-form workout');
    await expectOrder(page, [e, b]);

    await expect(select(page, 'Exercise').getByRole('option')).toHaveText([
      'Any',
      names.bench,
      names.squat,
    ]);
    await select(page, 'Exercise').selectOption(names.squat);
    await expectOrder(page, [b]);
    await choosePeriod(page, 'Month');
    await expect(count(page)).toHaveText('0 of 5 workouts');
    await expect(page.getByText('No workouts match.')).toBeVisible();
    await expect(list(page)).toHaveCount(0);
    await expect(
      page.getByText(`March 2027 · Free-form workout · ${names.squat}`, { exact: true }),
    ).toBeVisible();
    await expect(button(page, 'Filter · 3')).toBeVisible();

    await button(page, 'Clear').click();
    await expectOrder(page, [e, d, c, b, a]);
    await expect(button(page, 'Filter')).toBeFocused();
    await expect(button(page, 'Clear')).toHaveCount(0);
    await expect(select(page, 'Routine')).toHaveValue('');
    await expect(page.getByRole('radio', { name: 'All time' })).toBeChecked();
  });

  test('by a date range, which counts both its days', async ({ page }) => {
    const { b, c, d, e } = rows;
    await openHistory(page);
    await button(page, 'Filter').click();
    await choosePeriod(page, 'Last 30 days');
    await choosePeriod(page, 'Date range');
    // It starts as the period until today.
    await expect(page.getByLabel('From')).toHaveValue('2027-02-09');
    await expect(page.getByLabel('To', { exact: true })).toHaveValue('2027-03-10');
    await expectOrder(page, [e, d, c]);

    await page.getByLabel('From').fill('2027-01-05');
    await page.getByLabel('To', { exact: true }).fill('2027-02-20');
    await expectOrder(page, [c, b]);
    await expect(page.getByText(/^5 January [–-] 20 February 2027$/)).toBeVisible();
    await page.getByLabel('To', { exact: true }).fill('2027-02-19');
    await expectOrder(page, [b]);

    await page.getByLabel('To', { exact: true }).fill('2027-01-01');
    await expect(page.getByRole('alert')).toHaveText('The end date is before the start date.');
    await expect(list(page)).toHaveCount(0);
    await expectAccessible(page);

    await choosePeriod(page, 'All time');
    await expect(count(page)).toHaveText('5 workouts');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('keeps them, and the place, when a workout is opened and left', async ({
    page,
    request,
  }) => {
    const id = await done(request, '2027-03-10T09:00:00.000Z');
    const many = Array.from({ length: 70 }, (_, n) =>
      row(new Date(Date.parse('2026-12-01T08:00:00Z') - n * 86_400_000).toISOString(), 30, n),
    );
    const real = row('2027-03-10T09:00:00.000Z', 45, 33, { id });
    await withRows(page, [...many, real]);
    await openHistory(page);
    await select(page, 'Sort').selectOption('Most volume first');
    await button(page, 'Filter').click();
    await select(page, 'Routine').selectOption('Free-form workout');
    await button(page, 'Show more').click();
    await expect(links(page)).toHaveCount(2 * PAGE);
    await workout(page, id).scrollIntoViewIfNeeded();
    const place = await scrollY(page);
    expect(place).toBeGreaterThan(500);
    // Not left to the browser, whose own restoring depends on when the page is drawn.
    await page.evaluate(() => {
      history.scrollRestoration = 'manual';
    });

    await workout(page, id).click();
    await expect(button(page, 'Delete workout')).toBeVisible();
    expect(await scrollY(page)).toBe(0);
    await page.getByRole('main').getByRole('link', { name: 'History' }).click();

    await expect(links(page)).toHaveCount(2 * PAGE);
    await expect(select(page, 'Sort')).toHaveValue('volume');
    await expect(select(page, 'Routine')).toHaveValue('free');
    await expect.poll(() => scrollY(page)).toBe(place);

    // Opened again, it starts fresh.
    await page.getByRole('main').getByRole('link', { name: 'Home' }).click();
    await page.getByRole('link', { name: 'All history' }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(select(page, 'Sort')).toHaveValue('newest');
    expect(await scrollY(page)).toBe(0);
  });

  test('one step back leaves it, however often it was sorted and filtered', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'All history' }).click();
    await select(page, 'Sort').selectOption('Oldest first');
    await button(page, 'Filter').click();
    await choosePeriod(page, 'Month');
    await expect(count(page)).toHaveText('2 of 5 workouts');

    await page.goBack();
    await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
  });

  test('ignores an address that means nothing, and finds nothing for what is gone', async ({
    page,
  }) => {
    const { a, b, c, d, e } = rows;
    await page.goto('/history?sort=shortest&period=7&show=-3&open=maybe&other=1');
    await expectOrder(page, [e, d, c, b, a]);

    await page.goto(`/history?routine=id:${randomUUID()}&open=true`);
    await expect(count(page)).toHaveText('0 of 5 workouts');
    await expect(select(page, 'Routine').locator('option:checked')).toHaveText('Unknown');
    await button(page, 'Clear').click();
    await expectOrder(page, [e, d, c, b, a]);
  });

  test('starts at the top of another list, and goes on reading at what "Show more" added', async ({
    page,
  }) => {
    const many = Array.from({ length: 65 }, (_, n) =>
      row(new Date(Date.parse('2027-03-01T08:00:00Z') - n * 86_400_000).toISOString(), 30, n),
    );
    await withRows(page, many);
    await openHistory(page);
    await expect(links(page)).toHaveCount(PAGE);
    // As wide as the list's text, and clear of the list and of what is below the page.
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    const more = await button(page, 'Show more').boundingBox();
    const main = await page.getByRole('main').boundingBox();
    const end = await list(page).boundingBox();
    const nav = await page.getByRole('navigation').boundingBox();
    if (!more || !main || !end || !nav) throw new Error('No layout');
    expect(more.x - main.x).toBeCloseTo(20, 0);
    expect(main.x + main.width - more.x - more.width).toBeCloseTo(20, 0);
    expect(more.y - end.y - end.height).toBeGreaterThanOrEqual(20);
    const below = nav.y > more.y ? nav.y : (page.viewportSize()?.height ?? 0);
    expect(below - more.y - more.height).toBeGreaterThanOrEqual(32);
    const place = await scrollY(page);
    expect(place).toBeGreaterThan(500);
    await button(page, 'Show more').click();
    await expect(links(page)).toHaveCount(2 * PAGE);
    await expect(links(page).nth(PAGE)).toBeFocused();
    // The page stays where it was.
    expect(await scrollY(page)).toBe(place);
    await button(page, 'Show more').click();
    await expect(links(page)).toHaveCount(65);
    await expect(links(page).nth(2 * PAGE)).toBeFocused();
    await expect(button(page, 'Show more')).toHaveCount(0);

    await select(page, 'Sort').selectOption('Oldest first');
    await expect(links(page)).toHaveCount(PAGE);
  });

  test('in pounds and in Dutch', async ({ page, request }) => {
    await request.patch('/api/settings', { data: { weightUnit: 'lb', language: 'nl' } });
    await page.goto('/history?sort=volume&period=month&open=true');

    await expect(page.getByRole('heading', { level: 1, name: 'Geschiedenis' })).toBeVisible();
    await expect(count(page)).toHaveText('2 van 5 trainingen');
    await expect(links(page).first()).toHaveText(/17\u00a0637 lb$/);
    await expect(select(page, 'Sorteren').locator('option:checked')).toHaveText(
      'Meeste volume eerst',
    );
    await expect(select(page, 'Routine').getByRole('option')).toHaveText([
      'Alle',
      'Vrije training',
      'Old arms (verwijderd)',
      'Push day',
    ]);
    await expect(page.getByText('maart 2027', { exact: true })).toBeVisible();
  });
});

test('a workout opened by its address leads to History', async ({ page, request }) => {
  const id = await done(request, justNow());
  await page.goto(`/workouts/${id}`);
  await page.getByRole('main').getByRole('link', { name: 'History' }).click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(workout(page, id)).toBeVisible();

  await page.goto(`/workouts/${randomUUID()}`);
  await expect(page.getByText("This workout doesn't exist.")).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'History' }).click();
  await expect(page).toHaveURL(/\/history$/);
});

test('a second tap on the back link goes back once', async ({ page, request }) => {
  const id = await done(request, justNow());
  await page.goto('/');
  await page.getByRole('link', { name: 'All history' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await workout(page, id).click();
  await expect(button(page, 'Delete workout')).toBeVisible();

  await page
    .getByRole('main')
    .getByRole('link', { name: 'History' })
    .evaluate((link: HTMLAnchorElement) => {
      link.click();
      link.click();
    });
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/history$/);
});

test('says so when nothing was completed yet, and when it could not be loaded', async ({
  page,
}) => {
  await withRows(page, []);
  await openHistory(page);
  await expect(page.getByText(/^No completed workouts yet\./)).toBeVisible();
  await expect(select(page, 'Sort')).toHaveCount(0);
  await expectAccessible(page);

  const other = await page.context().browser()?.newContext();
  const failing = await other?.newPage();
  if (!failing) throw new Error('No second browser context');
  await failing.route('**/api/workouts/rows', (route) =>
    route.fulfill({
      status: 400,
      json: { error: { code: 'invalid_input', message: 'No.' } },
    }),
  );
  await failing.goto(new URL('/history', page.url()).href);
  await expect(failing.getByText("The history couldn't be loaded.")).toBeVisible();
  await expect(select(failing, 'Sort')).toHaveCount(0);
  await other?.close();
});

test('keeps the details of the 30 newest workouts on the device', async ({ page }) => {
  const rows = Array.from({ length: 35 }, (_, n) =>
    row(new Date(Date.parse('2027-03-01T08:00:00Z') - n * 86_400_000).toISOString(), 30, n),
  );
  const asked = new Set<string>();
  await withRows(page, rows);
  await page.context().route(/\/api\/workouts\/[0-9a-f-]{36}$/, (route) => {
    asked.add(new URL(route.request().url()).pathname.split('/').at(-1) ?? '');
    return route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'No.' } } });
  });
  await page.goto('/');
  await expect.poll(() => asked.size).toBe(30);
  await page.waitForTimeout(300);
  expect([...asked].sort()).toEqual(
    rows
      .slice(0, 30)
      .map((r) => r.id)
      .sort(),
  );
});

test('works with the server unreachable: finished and deleted workouts are sorted and filtered too', async ({
  page,
  context,
  request,
  browserName,
}) => {
  test.setTimeout(60_000);
  const name = `Offline ${randomUUID().slice(0, 8)}`;
  await createExercise(request, name);
  const old = await done(request, justNow(), 900);
  const rowsOnServer = async () =>
    ((await (await request.get('/api/workouts/rows')).json()) as { workouts: Row[] }).workouts;
  const before = await rowsOnServer();

  // One route from the start, switched below (Playwright's WebKit ignores later routes).
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  await page.goto('/');
  await expect(button(page, 'Start workout')).toBeEnabled();
  await page.waitForLoadState('networkidle');
  // Saved on the device at most a second after a change.
  await page.waitForTimeout(1500);

  serverDown = true;
  // A new tab rather than a reload, as in offline.spec.ts (Playwright's WebKit).
  await page.close();
  const app = await context.newPage();
  await app.goto('/');
  await startFreeForm(app);
  await button(app, 'Add exercise').click();
  const picker = app.getByRole('dialog', { name: 'Add exercise' });
  await picker.getByRole('textbox', { name: 'Search or create' }).fill(name);
  await picker.getByRole('button', { name, exact: true }).click();
  await button(app, 'Log set 1').click();
  await expect(button(app, /^Set 1[^0-9]/)).toBeVisible();
  await button(app, 'Finish workout').click();
  await expect(app).toHaveURL(/:\d+\/$/);

  await app.waitForTimeout(GUARD_MS);
  await app.getByRole('link', { name: 'All history' }).click();
  await expect(app.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await expect(count(app)).toHaveText(new RegExp(`^${String(before.length + 1)} workouts`));
  await button(app, 'Filter').click();
  await select(app, 'Exercise').selectOption(name);
  await expect(count(app)).toHaveText(`1 of ${String(before.length + 1)} workouts`);
  await expect(links(app)).toContainText('1 exercise · 1 set');

  // The one with the most volume, deleted here.
  await button(app, 'Clear').click();
  await select(app, 'Sort').selectOption('Most volume first');
  await workout(app, old).click();
  await button(app, 'Delete workout').click();
  await app.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(app).toHaveURL(/\/history\?/);
  await expect(select(app, 'Sort')).toHaveValue('volume');
  await expect(workout(app, old)).toHaveCount(0);
  await expect(count(app)).toHaveText(new RegExp(`^${String(before.length)} workouts?$`));
  // There, requests may get through again by now.
  if (browserName !== 'webkit') expect(await rowsOnServer()).toHaveLength(before.length);

  serverDown = false;
  await announceOnline(app);
  await expect
    .poll(async () => (await rowsOnServer()).some((r) => r.id === old), { timeout: 20_000 })
    .toBe(false);
  await expect(app.getByText(/waiting to sync/)).toHaveCount(0);
  await expect(count(app)).toHaveText(new RegExp(`^${String(before.length)} workouts?$`));
  await select(app, 'Exercise').selectOption(name);
  await expect(links(app)).toHaveCount(1);
});

for (const theme of ['dark', 'light']) {
  test(`is accessible in the ${theme} theme, and fits 320 px in Dutch`, async ({
    page,
    request,
  }) => {
    await request.patch('/api/settings', { data: { theme, language: 'nl' } });
    const routineName = `Een heel lange naam ${'x'.repeat(58)}`;
    await withRows(page, [
      row('2027-03-01T08:00:00Z', 599_999, 987_654_321, { routineName }),
      ...Array.from({ length: 34 }, (_, n) =>
        row(new Date(Date.parse('2027-02-28T08:00:00Z') - n * 86_400_000).toISOString(), 30, n),
      ),
    ]);
    await page.setViewportSize({ width: 320, height: 700 });
    const fits = async (targets: Locator) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
      );
      const small = await targets.evaluateAll((all) =>
        all
          .map((el) => ({ text: el.textContent, box: el.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
          .map(({ text }) => text),
      );
      expect(small).toEqual([]);
    };
    const targets = page.locator(
      'main a, main button, main select, main label:has(input[type=radio]), main input[type=date]',
    );

    await page.goto('/history?sort=volume');
    await expect(page.getByText(/987\u00a0654\u00a0321 kg/)).toBeVisible();
    await expectAccessible(page);
    await fits(targets);

    await button(page, 'Filteren').click();
    await page.getByRole('group', { name: 'Periode' }).getByText('Datumbereik').click();
    await select(page, 'Routine').selectOption(`${routineName} (verwijderd)`);
    await expect(count(page)).toHaveText('1 van 35 trainingen');
    await expectAccessible(page);
    await fits(targets);
    await select(page, 'Sorteren').selectOption('Langste eerst');
    await fits(targets);
  });
}
