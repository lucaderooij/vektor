import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { announceOnline } from './online.ts';
import { GUARD_MS } from './start.ts';

// Future 7: the Home tab. The browser's clock is in a week of its own, so neither the day of the
// run nor the other tests' workouts matter.

const WEDNESDAY_NOON = new Date('2026-03-11T12:00:00+01:00');
const DEFAULTS = { weightUnit: 'kg', effortUnit: 'rir', theme: 'dark', language: 'en' };
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const [MONDAY, WEDNESDAY, THURSDAY] = [1, 3, 4];

test.use({ timezoneId: 'Europe/Amsterdam' });

test.beforeEach(async ({ page, request }) => {
  const active = (await (await request.get('/api/workouts/active')).json()) as {
    workout: { id: string } | null;
  };
  if (active.workout) await request.delete(`/api/workouts/${active.workout.id}`);
  const { routines } = (await (await request.get('/api/routines')).json()) as {
    routines: { id: string }[];
  };
  for (const { id } of routines) await request.delete(`/api/routines/${id}`);
  for (const { id } of await thisWeek(request)) await request.delete(`/api/workouts/${id}`);
  await request.patch('/api/settings', { data: DEFAULTS });
  await page.clock.install({ time: WEDNESDAY_NOON });
});

test.afterEach(async ({ request }) => {
  await request.patch('/api/settings', { data: DEFAULTS });
});

type SetRow = [weightKg: number | null, reps: number];

interface ServerWorkout {
  id: string;
  startedAt: string;
  routine: { id: string | null; name: string } | null;
  exercises: { sets: { weightKg: number; reps: number }[] }[];
}

/** The completed workouts the server has in the week of the tests. */
async function thisWeek(request: APIRequestContext): Promise<ServerWorkout[]> {
  const res = await request.get('/api/workouts/recent?from=2026-03-01T00:00:00Z');
  const { workouts } = (await res.json()) as { workouts: ServerWorkout[] };
  return workouts.filter((w) => w.startedAt < '2026-04');
}

async function createExercise(request: APIRequestContext) {
  const id = randomUUID();
  const name = `Bench press ${id.slice(0, 8)}`;
  expect((await request.post('/api/exercises', { data: { id, name } })).ok()).toBe(true);
  return id;
}

const withIds = (sets: SetRow[]) =>
  sets.map(([weightKg, reps]) => ({ id: randomUUID(), weightKg, reps, rir: null }));

interface Planned {
  id: string;
  name: string;
  exerciseId: string;
  plan: SetRow[];
}

/** A routine with one exercise, through the API. */
async function makeRoutine(
  request: APIRequestContext,
  name: string,
  days: number[],
  plan: SetRow[] = [
    [80, 8],
    [80, 8],
  ],
): Promise<Planned> {
  const id = randomUUID();
  const exerciseId = await createExercise(request);
  await request.post('/api/routines', { data: { id, name } });
  const added = await request.post(`/api/routines/${id}/exercises`, {
    data: { id: randomUUID(), exerciseId, sets: withIds(plan) },
  });
  expect(added.ok()).toBe(true);
  if (days.length > 0) {
    const schedule = { kind: 'weekdays', days };
    expect((await request.patch(`/api/routines/${id}`, { data: { schedule } })).ok()).toBe(true);
  }
  return { id, name, exerciseId, plan };
}

/** A workout through the API, finished after 50 minutes. */
async function done(
  request: APIRequestContext,
  startedAt: string,
  sets: SetRow[],
  routine: Planned | null = null,
) {
  const id = randomUUID();
  const weId = randomUUID();
  const exerciseId = routine?.exerciseId ?? (await createExercise(request));
  await request.post('/api/workouts', {
    data: {
      id,
      startedAt,
      timezone: 'Europe/Amsterdam',
      ...(routine ? { routine: { id: routine.id, name: routine.name } } : {}),
    },
  });
  await request.post(`/api/workouts/${id}/exercises`, {
    data: {
      id: weId,
      exerciseId,
      ...(routine ? { plannedSets: withIds(routine.plan) } : {}),
    },
  });
  for (const set of withIds(sets)) {
    await request.post(`/api/workout-exercises/${weId}/sets`, { data: set });
  }
  const endedAt = new Date(Date.parse(startedAt) + 50 * 60_000).toISOString();
  expect((await request.patch(`/api/workouts/${id}`, { data: { endedAt } })).ok()).toBe(true);
  return id;
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const week = (page: Page) => page.getByRole('list', { name: 'Days of this week' });
const day = (page: Page, text: string) =>
  week(page).getByRole('listitem').filter({ hasText: text });
const today = (page: Page) => page.getByRole('region', { name: 'Today' });
const totals = (page: Page) => page.getByRole('region', { name: 'This week' });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Start workout' });

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

async function openHome(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
}

async function logAndFinish(page: Page, sets: number) {
  for (let n = 1; n <= sets; n++) {
    await button(page, `Log set ${String(n)}`).click();
    await expect(button(page, new RegExp(`^Set ${String(n)} ?: `))).toBeVisible();
  }
  // Finish ignores taps for half a second after a set was logged.
  await expect(async () => {
    await button(page, 'Finish workout').click({ timeout: 1000 });
    await expect(page).toHaveURL(/:\d+\/$/, { timeout: 1000 });
  }).toPass();
}

const homeTab = (page: Page) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' });

test('shows the week with its planned and completed sessions, and today', async ({
  page,
  request,
}) => {
  const push = await makeRoutine(request, 'Push day', [MONDAY, THURSDAY]);
  const legs = await makeRoutine(request, 'Leg day', [WEDNESDAY]);
  await done(request, '2026-03-09T17:00:00Z', [[80, 8]], push);
  await done(request, '2026-03-10T17:00:00Z', [[50, 10]]);
  // Last week's and next week's don't count.
  await done(request, '2026-03-08T17:00:00Z', [[500, 10]]);

  await openHome(page);

  await expect(week(page).getByRole('listitem')).toHaveCount(7);
  await expect(day(page, 'Monday 9 March')).toHaveText(/Push day, completed/);
  await expect(day(page, 'Tuesday 10 March')).toHaveText(/Free-form workout, completed/);
  await expect(day(page, 'Wednesday 11 March')).toHaveText(/Leg day, planned/);
  await expect(day(page, 'Thursday 12 March')).toHaveText(/Push day, planned/);
  await expect(day(page, 'Friday 13 March')).not.toHaveText(/planned|completed/);

  const current = week(page).locator('[aria-current="date"]');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveText(/Wednesday 11 March/);

  await expect(today(page).getByText(legs.name)).toBeVisible();
  await expect(today(page).getByText('1 exercise · 2 sets')).toBeVisible();

  // Planned: 2 × 80 × 8 for each of the three sessions.
  await expect(totals(page)).toContainText('2 of 3 planned workouts');
  await expect(totals(page)).toContainText('1140 of 3840 kg planned');
});

test('starts the planned workout in one tap, and shows it completed', async ({ page, request }) => {
  const push = await makeRoutine(request, 'Push day', [WEDNESDAY]);
  await openHome(page);

  await button(page, 'Start Push day').click();
  await expect(page).toHaveURL(/\/workout$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Push day' })).toBeVisible();
  await logAndFinish(page, 2);

  await homeTab(page).click();
  await expect(homeTab(page)).toHaveAttribute('aria-current', 'page');
  await expect(day(page, 'Wednesday 11 March')).toHaveText(/Push day, completed/);
  await expect(button(page, 'Start Push day')).toHaveCount(0);
  await expect(totals(page)).toContainText('1 of 1 planned workouts');
  await expect(totals(page)).toContainText('1280 of 1280 kg planned');

  await expect.poll(async () => (await thisWeek(request)).length).toBe(1);
  const [saved] = await thisWeek(request);
  expect(saved?.routine).toEqual({ id: push.id, name: 'Push day' });

  await today(page)
    .getByRole('link', { name: /Push day/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/workouts/${saved?.id ?? 'none'}$`));
});

test('Start workout offers the planned workout, a free-form session and the other routines', async ({
  page,
  request,
}) => {
  await makeRoutine(request, 'Arm day', []);
  await makeRoutine(request, 'Push day', [WEDNESDAY]);
  await makeRoutine(request, 'Zone day', [THURSDAY]);
  await openHome(page);

  const start = button(page, 'Start workout');
  await start.click();
  await expect(dialog(page).getByRole('listitem')).toHaveText([
    /^Push day Planned today · 1 exercise · 2 sets$/,
    /^Free-form workout/,
    /^Arm day/,
    /^Zone day/,
  ]);
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(start).toBeFocused();

  await start.click();
  await dialog(page)
    .getByRole('button', { name: /^Free-form workout/ })
    .click();
  await expect(page).toHaveURL(/\/workout$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Workout' })).toBeVisible();
});

test('without routines, Start workout starts a free-form session at once', async ({ page }) => {
  await openHome(page);
  await expect(today(page)).toContainText('Nothing planned today.');
  await expect(totals(page)).toContainText('0 workouts');
  await expect(totals(page)).toContainText('0 kg');

  await button(page, 'Start workout').click();
  await expect(page).toHaveURL(/\/workout$/);
});

test('a rest day names the next session', async ({ page, request }) => {
  await makeRoutine(request, 'Push day', [THURSDAY]);
  await makeRoutine(request, 'Leg day', [MONDAY]);
  await openHome(page);

  await expect(today(page)).toContainText('Nothing planned today.');
  await expect(today(page)).toContainText('Next: Push day, tomorrow');
});

test('Start workout stays above the navigation bar, whatever is scrolled or noticed', async ({
  page,
  request,
  isMobile,
}) => {
  for (const name of ['Arm day', 'Leg day', 'Push day']) {
    await makeRoutine(request, name, [WEDNESDAY]);
  }
  await page.addInitScript(() => {
    localStorage.setItem('vektor.iosInstallHint.dismissed', '1');
  });
  await page.setViewportSize({ width: isMobile ? 402 : 1280, height: 560 });
  await openHome(page);
  const start = button(page, 'Start workout');
  await expect(button(page, 'Start Push day')).toBeVisible();
  const before = await start.boundingBox();
  const nav = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
  if (!before || !nav) throw new Error('No layout');
  const floor = isMobile ? nav.y : 560;
  expect(floor - before.y - before.height).toBeGreaterThanOrEqual(8);
  expect(floor - before.y - before.height).toBeLessThanOrEqual(24);

  // The end of the page comes clear of it.
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect(await start.boundingBox()).toEqual(before);
  const last = await totals(page).getByRole('listitem').last().boundingBox();
  expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(before.y - 8);
  await expectAccessible(page);

  // A notice is above it, and doesn't move it.
  await page.evaluate(() => {
    const notice = document.createElement('div');
    notice.style.height = '60px';
    document.querySelector('.notices')?.append(notice);
  });
  expect(await start.boundingBox()).toEqual(before);
  const notices = await page.locator('.notices').boundingBox();
  expect((notices?.y ?? 0) + (notices?.height ?? 0)).toBeLessThanOrEqual(before.y - 8);

  // Only Home has it.
  await page.getByRole('navigation').getByRole('link', { name: 'Routines' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Routines' })).toBeVisible();
  const onRoutines = await page.locator('.notices').boundingBox();
  expect((onRoutines?.y ?? 0) + (onRoutines?.height ?? 0)).toBeCloseTo(floor, 0);
});

test('follows the day and the week while the app stays open', async ({ page, request }) => {
  await makeRoutine(request, 'Push day', [THURSDAY]);
  await done(request, '2026-03-10T17:00:00Z', [[50, 10]]);
  await openHome(page);
  const current = week(page).locator('[aria-current="date"]');
  await expect(current).toHaveText(/Wednesday 11 March/);
  await expect(totals(page)).toContainText('1 of 1 planned workouts');

  await page.clock.fastForward('12:01:00');
  await expect(current).toHaveText(/Thursday 12 March/);
  await expect(button(page, 'Start Push day')).toBeVisible();

  // Monday: a new week, with nothing completed yet.
  await page.clock.fastForward(4 * 24 * 3_600_000);
  await expect(current).toHaveText(/Monday 16 March/);
  await expect(totals(page)).toContainText('0 of 1 planned workouts');
});

test('a workout in progress is resumed, and nothing else can be started', async ({
  page,
  request,
}) => {
  await makeRoutine(request, 'Leg day', [WEDNESDAY]);
  await makeRoutine(request, 'Push day', [WEDNESDAY]);
  await openHome(page);
  await button(page, 'Start Push day').click();
  await expect(page).toHaveURL(/\/workout$/);

  await homeTab(page).click();
  await expect(today(page).getByRole('listitem').filter({ hasText: 'Push day' })).toContainText(
    'In progress',
  );
  await expect(button(page, /^Start/)).toHaveCount(0);
  await expect(page.getByText(/^In progress since 12:/)).toBeVisible();
  await button(page, 'Resume workout').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Push day' })).toBeVisible();
});

test('works with the server unreachable, opened at Home only, and syncs once', async ({
  page,
  context,
  request,
  browserName,
}) => {
  test.setTimeout(60_000);
  await makeRoutine(request, 'Push day', [WEDNESDAY]);
  const before = await makeRoutine(request, 'Before day', []);
  // Now, not in the tests' week: History shows the newest 30, and the other tests
  // and devices may have left more than that (CI's share one database).
  await done(request, new Date().toISOString(), [[80, 8]], before);
  // One route from the start, switched below (Playwright's WebKit ignores later routes).
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  await openHome(page);
  await expect(button(page, 'Start Push day')).toBeVisible();
  await expect(totals(page)).toContainText('0 of 1 planned workouts');
  // Saved on the device at most a second after a change.
  await page.waitForTimeout(1500);

  serverDown = true;
  // A new tab rather than a reload, as in offline.spec.ts (Playwright's WebKit).
  await page.close();
  const app = await context.newPage();
  await app.goto('/');
  await expect(totals(app)).toContainText('0 of 1 planned workouts');
  await button(app, 'Start Push day').click();
  await expect(app).toHaveURL(/\/workout$/);
  await logAndFinish(app, 2);

  // Everything the other screens need came along with Home.
  await app.waitForTimeout(GUARD_MS);
  await app.getByRole('link', { name: 'All history' }).click();
  await expect(app.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  const history = app.getByRole('main').getByRole('list');
  await expect(history).toContainText('Push day');
  await expect(history).toContainText('Before day');
  await homeTab(app).click();
  await expect(day(app, 'Wednesday 11 March')).toHaveText(/Push day, completed/);
  await expect(totals(app)).toContainText('1 of 1 planned workouts');
  await expect(totals(app)).toContainText('1280 of 1280 kg planned');
  // There, requests may get through again by now.
  if (browserName !== 'webkit') expect(await thisWeek(request)).toHaveLength(0);

  serverDown = false;
  await announceOnline(app);
  await expect.poll(async () => (await thisWeek(request)).length, { timeout: 20_000 }).toBe(1);
  await expect(app.getByText(/waiting to sync/)).toHaveCount(0);
  await expect(totals(app)).toContainText('1 of 1 planned workouts');
  await expect(totals(app)).toContainText('1280 of 1280 kg planned');
});

test('a weight left open counts as last time, or is named as not counted', async ({
  page,
  request,
}) => {
  const push = await makeRoutine(
    request,
    'Push day',
    [THURSDAY],
    [
      [null, 10],
      [null, 10],
    ],
  );
  await makeRoutine(
    request,
    'Leg day',
    [THURSDAY],
    [
      [100, 5],
      [null, 5],
    ],
  );
  await done(request, '2026-03-08T09:00:00Z', [[60, 5]], push);
  await openHome(page);

  await expect(totals(page)).toContainText('0 of 1700 kg planned');
  await expect(totals(page)).toContainText('Not counted: 1 planned set without a weight.');
});

test('in pounds and in Dutch', async ({ page, request }) => {
  await makeRoutine(request, 'Duwdag', [WEDNESDAY], [[100, 10]]);
  await done(request, '2026-03-09T17:00:00Z', [[50, 10]]);
  await request.patch('/api/settings', { data: { weightUnit: 'lb', language: 'nl' } });
  await page.goto('/');

  const region = page.getByRole('region', { name: 'Deze week' });
  await expect(region).toContainText('1 van 1 geplande trainingen');
  await expect(region).toContainText('1102 van 2205 lb gepland');
  await expect(region).toContainText('2\u00a0205');
  await expect(button(page, 'Duwdag starten')).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Dagen van deze week' }).getByRole('listitem').nth(2),
  ).toHaveText(/woensdag 11 maart.*Duwdag, gepland/);
});

for (const theme of ['dark', 'light']) {
  test(`is accessible in the ${theme} theme, and fits 320 px in Dutch`, async ({
    page,
    request,
  }) => {
    const push = await makeRoutine(request, 'Push day', [MONDAY, WEDNESDAY]);
    await makeRoutine(
      request,
      `Een heel lange naam ${'x'.repeat(55)}`,
      [WEDNESDAY],
      [
        [999, 99],
        [null, 5],
      ],
    );
    await done(request, '2026-03-11T08:00:00Z', [[80, 8]], push);
    await done(request, '2026-03-11T09:00:00Z', [[999.5, 999]]);
    await request.patch('/api/settings', { data: { theme, language: 'nl' } });
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Deze week' })).toContainText('2 van 3');
    await expectAccessible(page);

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    // The tabs' labels keep apart, from each other and from the edges.
    const labels = await page
      .getByRole('navigation')
      .getByRole('link')
      .evaluateAll((links) =>
        links.map((link) => {
          const range = document.createRange();
          range.selectNodeContents(link);
          const { left, right } = range.getBoundingClientRect();
          return { left, right };
        }),
      );
    expect(labels).toHaveLength(5);
    for (const [n, { left }] of labels.entries()) {
      expect(left - (labels[n - 1]?.right ?? 0)).toBeGreaterThanOrEqual(n === 0 ? 2 : 4);
    }
    expect(labels.at(-1)?.right).toBeLessThanOrEqual(318);
    for (const target of await page.locator('main').getByRole('button').all()) {
      const box = await target.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
  });
}
