import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { announceOnline } from './online.ts';

// Future 9: personal records and favourites. The rows come from a list of the test's own, except
// where the server itself is tested; the exercises and favourites are the server's.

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

interface Exercise {
  id: string;
  name: string;
  favourite: boolean;
}

async function exercisesOf(request: APIRequestContext): Promise<Exercise[]> {
  const res = await request.get('/api/exercises');
  return ((await res.json()) as { exercises: Exercise[] }).exercises;
}

const favouriteIds = async (request: APIRequestContext) =>
  (await exercisesOf(request)).filter((e) => e.favourite).map((e) => e.id);

test.beforeEach(async ({ request }) => {
  const active = (await (await request.get('/api/workouts/active')).json()) as {
    workout: { id: string } | null;
  };
  if (active.workout) await request.delete(`/api/workouts/${active.workout.id}`);
  for (const id of await favouriteIds(request)) {
    await request.delete(`/api/exercises/${id}/favourite`);
  }
  await request.patch('/api/settings', { data: DEFAULTS });
});

test.afterEach(async ({ request }) => {
  await request.patch('/api/settings', { data: DEFAULTS });
});

type Lifted = [weightKg: number, reps: number];

/** Sorts by its name first; unique, as the other tests' are too. */
const named = (name: string) => `${name} ${randomUUID().slice(0, 8)}`;

async function createExercise(request: APIRequestContext, name: string) {
  const exercise = { id: randomUUID(), name: named(name) };
  expect((await request.post('/api/exercises', { data: exercise })).ok()).toBe(true);
  return exercise;
}

async function favour(request: APIRequestContext, ...exercises: { id: string }[]) {
  for (const { id } of exercises) {
    expect((await request.put(`/api/exercises/${id}/favourite`)).status()).toBe(204);
  }
}

const row = (startedAt: string, lifts: [exercise: { id: string }, ...sets: Lifted[]][]) => ({
  id: randomUUID(),
  startedAt,
  endedAt: new Date(Date.parse(startedAt) + 3_600_000).toISOString(),
  timezone: 'Europe/Amsterdam',
  routineId: null,
  routineName: null,
  exerciseCount: lifts.length,
  setCount: lifts.length,
  exerciseIds: lifts.map(([{ id }]) => id),
  lifts: lifts.map(([{ id }, ...sets]) => ({ exerciseId: id, sets })),
  volumeKg: 1000,
});

/**
 * Answers the rows with these, whatever the server has. For one page load per tab: Playwright's
 * WebKit stops intercepting requests after a reload.
 */
async function withRows(page: Page, rows: unknown[]) {
  await page
    .context()
    .route('**/api/workouts/rows', (route) => route.fulfill({ json: { workouts: rows } }));
  await page.clock.install({ time: NOW });
}

/** A workout on the server of one exercise, completed unless it is left in progress. */
async function workoutOnServer(
  request: APIRequestContext,
  exercise: { id: string },
  startedAt: string,
  sets: Lifted[],
  inProgress = false,
) {
  const id = randomUUID();
  const weId = randomUUID();
  await request.post('/api/workouts', { data: { id, startedAt, timezone: 'Europe/Amsterdam' } });
  await request.post(`/api/workouts/${id}/exercises`, {
    data: { id: weId, exerciseId: exercise.id },
  });
  for (const [weightKg, reps] of sets) {
    const res = await request.post(`/api/workout-exercises/${weId}/sets`, {
      data: { id: randomUUID(), weightKg, reps, rir: null },
    });
    expect(res.ok()).toBe(true);
  }
  if (!inProgress) {
    const endedAt = new Date(Date.parse(startedAt) + 3_600_000).toISOString();
    expect((await request.patch(`/api/workouts/${id}`, { data: { endedAt } })).ok()).toBe(true);
  }
  return id;
}

const main = (page: Page) => page.getByRole('main');
const tab = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name, exact: true });
/** The link that the records on Progress are, with them as they are spoken. */
const favourites = (page: Page, name = /^Personal records/) =>
  main(page).getByRole('link', { name });
/** The rows on the records page, as far as they are of this exercise. */
const recordsOf = (page: Page, { name }: { name: string }) =>
  main(page).getByRole('listitem').filter({ hasText: name });
const star = (page: Page, { name }: { name: string }, language: 'en' | 'nl' = 'en') =>
  main(page).getByRole('button', {
    name: language === 'nl' ? `${name} als favoriet` : `Favourite ${name}`,
    exact: true,
  });

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

/** A bench press, a pull-up (with bodyweight and more) and push-ups, and their rows. */
async function threeLifts(request: APIRequestContext) {
  const bench = await createExercise(request, 'A bench');
  const pullUp = await createExercise(request, 'B pull-up');
  const pushUp = await createExercise(request, 'C push-up');
  const rows = [
    row('2026-12-31T23:30:00Z', [[bench, [90, 6], [100, 1]]]),
    row('2027-02-28T17:00:00Z', [
      [pullUp, [0, 15], [10, 5]],
      [pushUp, [0, 30]],
    ]),
    row('2027-03-01T17:00:00Z', [
      [bench, [80, 8], [102.5, 1], [60, 12]],
      [pullUp, [0, 12], [10, 4]],
    ]),
  ];
  return { bench, pullUp, pushUp, rows };
}

test("Progress shows the favourites' records, which open all of them", async ({
  page,
  request,
}) => {
  const { bench, pullUp, pushUp, rows } = await threeLifts(request);
  await favour(request, pushUp, bench);
  await withRows(page, rows);
  await page.goto('/');
  await tab(page, 'Progress').click();

  await expect(favourites(page)).toHaveAccessibleName(
    `Personal records ${bench.name}: 102.5 kg × 1, 1 Mar. ${pushUp.name}: 30 reps, 28 Feb.`,
  );
  const shown = main(page).getByRole('region', { name: 'Personal records' });
  await expect(shown.locator('li')).toHaveText([
    `102.5 kg × 1${bench.name}1 Mar`,
    `30 reps${pushUp.name}28 Feb`,
  ]);

  await favourites(page).click();
  await expect(page).toHaveURL(/\/records$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Personal records' })).toBeVisible();
  await expect(tab(page, 'Progress')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('navigation').locator('a[href="/records"]')).toHaveCount(0);
  await expect(main(page).getByRole('listitem')).toContainText([
    // The estimate: the best set, not the heaviest; on 1 January, 00:30 in Amsterdam.
    `${bench.name}: Heaviest set: 102.5 kg × 1, 1 Mar. Estimated 1RM: 104.5 kg, 1 Jan.`,
    `${pullUp.name}: Heaviest set: 10 kg × 5, 28 Feb. Bodyweight: 15 reps, 28 Feb.`,
    `${pushUp.name}: Bodyweight: 30 reps, 28 Feb.`,
  ]);
  await expect(recordsOf(page, pullUp)).toContainText('10 kg × 528 Feb–15 reps28 Feb · bodyweight');
  await expect(recordsOf(page, pushUp)).not.toContainText('–');
  await expect(star(page, bench)).toHaveAttribute('aria-pressed', 'true');
  await expect(star(page, pullUp)).toHaveAttribute('aria-pressed', 'false');

  await main(page).getByRole('link', { name: 'Progress' }).click();
  await expect(page).toHaveURL(/\/progress$/);
});

test('favourites are chosen and taken off, three at most, without a row moving', async ({
  page,
  request,
}) => {
  const four = [];
  for (const name of ['A', 'B', 'C', 'D']) four.push(await createExercise(request, name));
  const [first, , , fourth] = four;
  if (!first || !fourth) throw new Error('No exercises.');
  await withRows(page, [
    row(
      '2027-03-01T17:00:00Z',
      four.map((e) => [e, [50, 5]]),
    ),
  ]);
  await page.goto('/progress');
  await expect(favourites(page)).toHaveAccessibleName(
    'Personal records Choose up to 3 favourites to see their records here.',
  );
  await expect(
    main(page)
      .getByRole('paragraph', { includeHidden: true })
      .filter({ hasText: /^Choose up to/ }),
  ).toBeVisible();
  await favourites(page).click();

  const names = four.map(({ name }) => name);
  await expect(main(page).getByRole('listitem')).toContainText(names);
  for (const exercise of [...four.slice(0, 3)].reverse()) {
    await star(page, exercise).click();
    await expect(star(page, exercise)).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(main(page).getByRole('listitem')).toContainText(names);
  await expect(page.getByText('3 of 3 favourites')).toBeAttached();

  // A fourth says why it can't be, and focus returns to it.
  await star(page, fourth).click();
  const dialog = page.getByRole('dialog', { name: 'You have 3 favourites' });
  await expect(dialog).toContainText(`To choose ${fourth.name}, take another one off first.`);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(star(page, fourth)).toBeFocused();
  await expect(star(page, fourth)).toHaveAttribute('aria-pressed', 'false');

  await star(page, first).click();
  await expect(star(page, first)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('2 of 3 favourites')).toBeAttached();
  await star(page, fourth).click();
  await expect(star(page, fourth)).toHaveAttribute('aria-pressed', 'true');
  await expect(main(page).getByRole('listitem')).toContainText(names);

  await tab(page, 'Progress').click();
  const now = four.slice(1);
  await expect(favourites(page)).toHaveAccessibleName(
    `Personal records ${now.map(({ name }) => `${name}: 50 kg × 5, 1 Mar.`).join(' ')}`,
  );
  await expect
    .poll(async () => (await favouriteIds(request)).sort(), { timeout: 20_000 })
    .toEqual(now.map(({ id }) => id).sort());
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('the records on Progress are one row, each centred in its third', async ({
  page,
  request,
}) => {
  const three = [];
  for (const name of ['A', 'B', 'C']) three.push(await createExercise(request, name));
  await page.setViewportSize({ width: 402, height: 800 });
  await withRows(page, [
    row(
      '2027-03-01T17:00:00Z',
      three.map((e) => [e, [102.5, 5]]),
    ),
  ]);
  await page.goto('/progress');
  const shown = main(page).getByRole('region', { name: 'Personal records' }).locator('li');
  /** One row of as many equal columns, and everything in the middle of its column. */
  const expectRow = async () => {
    const cells = await shown.evaluateAll((all) =>
      all.map((el) => {
        const { x, y, width } = el.getBoundingClientRect();
        const lines = [...el.children].map((child) => {
          const range = document.createRange();
          range.selectNodeContents(child);
          const text = range.getBoundingClientRect();
          return Math.abs(text.x + text.width / 2 - (x + width / 2));
        });
        return { x, y, width, off: Math.max(...lines), lines: lines.length };
      }),
    );
    const first = cells[0];
    if (!first) throw new Error('No records.');
    for (const [n, { x, y, width, off, lines }] of cells.entries()) {
      expect(y).toBe(first.y);
      expect(Math.abs(width - first.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(x - (first.x + n * (first.width + 16)))).toBeLessThanOrEqual(1);
      expect(off).toBeLessThanOrEqual(1);
      expect(lines).toBe(3);
    }
    // They fill the row, however many there are.
    const whole = await shown.first().locator('..').boundingBox();
    expect(first.width * cells.length + 16 * (cells.length - 1)).toBeCloseTo(whole?.width ?? 0, 0);
  };

  for (const [n, exercise] of three.entries()) {
    await favourites(page).click();
    await star(page, exercise).click();
    await tab(page, 'Progress').click();
    await expect(shown).toHaveCount(n + 1);
    for (const width of [402, 1280, 320, 402]) {
      await page.setViewportSize({ width, height: 800 });
      await expectRow();
    }
  }
});

test('never more than fit: a fourth, while the choices of two devices are not settled', async ({
  page,
}) => {
  const four = ['A', 'B', 'C', 'D'].map((name) => ({
    id: randomUUID(),
    name: named(name),
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
    favourite: true,
  }));
  await page
    .context()
    .route('**/api/exercises', (route) => route.fulfill({ json: { exercises: four } }));
  await withRows(page, [
    row(
      '2027-03-01T17:00:00Z',
      four.map((e) => [e, [50, 5]]),
    ),
  ]);
  await page.goto('/progress');

  const names = four.slice(0, 3).map(({ name }) => name);
  await expect(favourites(page)).toHaveAccessibleName(
    `Personal records ${names.map((name) => `${name}: 50 kg × 5, 1 Mar.`).join(' ')}`,
  );
  await expect(
    main(page).getByRole('region', { name: 'Personal records' }).locator('li'),
  ).toHaveCount(3);
});

test('the server has three favourites at most, also when two come at once', async ({ request }) => {
  const four = [];
  for (const name of ['A', 'B', 'C', 'D']) four.push(await createExercise(request, name));
  await favour(request, ...four.slice(0, 2));

  const answers = await Promise.all(
    four.slice(2).map(async ({ id }) => {
      return (await request.put(`/api/exercises/${id}/favourite`)).status();
    }),
  );

  expect(answers.sort()).toEqual([204, 409]);
  expect(await favouriteIds(request)).toHaveLength(3);
});

test('a favourite is chosen with the server unreachable, and syncs', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60_000);
  const kept = await createExercise(request, 'A kept');
  const dropped = await createExercise(request, 'B dropped');
  for (const exercise of [kept, dropped]) {
    await workoutOnServer(request, exercise, '2026-11-01T08:00:00Z', [[50, 5]]);
  }
  await favour(request, dropped);
  // One route from the start, switched below (Playwright's WebKit ignores later routes).
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  // Home only: the records come along for later.
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  // Saved on the device at most a second after a change.
  await page.waitForTimeout(1500);

  serverDown = true;
  await tab(page, 'Progress').click();
  await favourites(page).click();
  await star(page, kept).click();
  await star(page, dropped).click();
  await expect(star(page, kept)).toHaveAttribute('aria-pressed', 'true');
  await expect(star(page, dropped)).toHaveAttribute('aria-pressed', 'false');
  expect(await favouriteIds(request)).toEqual([dropped.id]);
  // A new tab rather than a reload, as in offline.spec.ts (Playwright's WebKit).
  await page.waitForTimeout(1500);
  await page.close();
  const app = await context.newPage();
  await app.goto('/progress');
  await expect(favourites(app)).toHaveAccessibleName(
    new RegExp(`^Personal records ${kept.name}: 50 kg × 5, 1 Nov[^:]*\\.$`),
  );

  serverDown = false;
  await announceOnline(app);
  await expect.poll(() => favouriteIds(request), { timeout: 20_000 }).toEqual([kept.id]);
  await expect(app.getByText(/waiting to sync/)).toHaveCount(0);
  await expect(favourites(app)).toHaveAccessibleName(new RegExp(`^Personal records ${kept.name}:`));
});

test('records follow what was finished, changed and deleted with the server unreachable', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60_000);
  const bench = await createExercise(request, 'A bench');
  await favour(request, bench);
  await workoutOnServer(request, bench, '2026-10-01T08:00:00Z', [[80, 5]]);
  const best = await workoutOnServer(request, bench, '2026-10-02T08:00:00Z', [
    [100, 5],
    [100, 5],
  ]);
  const current = await workoutOnServer(request, bench, new Date().toISOString(), [[90, 5]], true);
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  const expectRecord = async (app: Page, record: string) => {
    await tab(app, 'Progress').click();
    await expect(favourites(app)).toHaveAccessibleName(
      new RegExp(`^Personal records ${bench.name}: ${record}, `),
    );
  };
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Resume workout' })).toBeVisible();
  // Opened once, its details are on the device.
  await page.goto(`/workouts/${best}`);
  await expect(page.getByRole('heading', { name: bench.name })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expectRecord(page, '100 kg × 5');
  await page.waitForTimeout(1500);

  serverDown = true;
  await page.close();
  const app = await context.newPage();
  await app.goto(`/workouts/${best}`);
  await app.getByRole('button', { name: /^Set 1.*100 × 5/ }).click();
  const dialog = app.getByRole('dialog', { name: 'Edit set 1' });
  await dialog.getByRole('button', { name: 'Increase reps' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expectRecord(app, '100 kg × 6');
  // The one in progress doesn't count until it is finished.
  await app.goto(`/workouts/${best}`);
  await app.getByRole('button', { name: 'Delete workout' }).click();
  await app.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(app).toHaveURL(/\/history$/);
  await expectRecord(app, '80 kg × 5');
  await tab(app, 'Home').click();
  await app.getByRole('button', { name: 'Resume workout' }).click();
  await app.getByRole('button', { name: 'Finish workout' }).click();
  await expect(app).toHaveURL(/:\d+\/$/);
  await expectRecord(app, '90 kg × 5');

  serverDown = false;
  await announceOnline(app);
  await expect
    .poll(
      async () => {
        const res = await request.get('/api/workouts/rows');
        const { workouts } = (await res.json()) as { workouts: { id: string }[] };
        const ids = workouts.map(({ id }) => id);
        return [ids.includes(best), ids.includes(current)];
      },
      { timeout: 20_000 },
    )
    .toEqual([false, true]);
  await expect(app.getByText(/waiting to sync/)).toHaveCount(0);
  await expectRecord(app, '90 kg × 5');
});

test('a favourite whose workouts are gone stays, without a record', async ({ page, request }) => {
  const gone = await createExercise(request, 'A gone');
  const other = await createExercise(request, 'B other');
  await favour(request, gone);
  await withRows(page, [row('2027-03-01T17:00:00Z', [[other, [50, 5]]])]);
  await page.goto('/progress');

  await expect(favourites(page)).toHaveAccessibleName(`Personal records ${gone.name}: –.`);
  await favourites(page).click();
  await expect(main(page).getByRole('listitem')).toHaveCount(2);
  await star(page, gone).click();
  await expect(main(page).getByRole('listitem')).toHaveCount(1);
});

test('says so when there are no records yet, or they are not known', async ({ page, request }) => {
  const bench = await createExercise(request, 'A bench');
  await withRows(page, []);
  await page.goto('/records');
  await expect(page.getByRole('heading', { name: 'No records yet' })).toBeVisible();
  await expectAccessible(page);

  // Rows of the version before, which don't say what was lifted.
  await favour(request, bench);
  const old = row('2027-03-01T17:00:00Z', [[bench, [50, 5]]]);
  const context = await page.context().browser()?.newContext();
  if (!context) throw new Error('No browser.');
  const app = await context.newPage();
  await withRows(app, [{ ...old, lifts: undefined }]);
  await app.goto(`${new URL(page.url()).origin}/progress`);
  await expect(favourites(app)).toHaveAccessibleName(`Personal records ${bench.name}: –.`);
  await favourites(app).click();
  await expect(app.getByText("The records couldn't be loaded.")).toBeVisible();
  await expect(main(app).getByRole('listitem')).toHaveCount(0);
  await context.close();
});

test('in pounds and in Dutch', async ({ page, request }) => {
  const { bench, pullUp, pushUp, rows } = await threeLifts(request);
  await favour(request, bench, pushUp);
  await request.patch('/api/settings', { data: { weightUnit: 'lb', language: 'nl' } });
  await withRows(page, rows);
  await page.goto('/progress');

  const link = favourites(page, /^Persoonlijke records/);
  await expect(link).toHaveAccessibleName(
    `Persoonlijke records ${bench.name}: 225.97 lb × 1, 1 mrt. ${pushUp.name}: 30 herh., 28 feb.`,
  );
  await link.click();
  await expect(main(page).getByRole('listitem')).toContainText([
    `${bench.name}: Zwaarste set: 225.97 lb × 1, 1 mrt. Geschatte 1RM: 230.4 lb, 1 jan.`,
    `${pullUp.name}: Zwaarste set: 22.05 lb × 5, 28 feb. Lichaamsgewicht: 15 herh., 28 feb.`,
    `${pushUp.name}: Lichaamsgewicht: 30 herh., 28 feb.`,
  ]);
  await expect(
    main(page).getByRole('button', { name: `${bench.name} als favoriet`, exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});

for (const theme of ['dark', 'light']) {
  test(`is accessible in the ${theme} theme, and fits 320 px in Dutch`, async ({
    page,
    request,
  }) => {
    const long = await createExercise(request, `A ${'weightlifting'.repeat(5)}`);
    const { bench, pullUp, rows } = await threeLifts(request);
    await favour(request, long, bench, pullUp);
    await request.patch('/api/settings', { data: { theme, language: 'nl', weightUnit: 'lb' } });
    await withRows(page, [
      row('2025-09-24T17:00:00Z', [
        [long, [498.9516, 999], [498.8382, 7]],
        [pullUp, [0, 999]],
      ]),
      ...rows,
    ]);
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/progress');
    for (const path of ['/progress', '/records']) {
      if (path === '/records') await favourites(page, /^Persoonlijke records/).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByText(/999/).first()).toBeVisible();
      await expectAccessible(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
      );
      // A long name takes two lines on Progress, and no more.
      if (path === '/progress') {
        const name = await main(page).locator('li').getByText(long.name).boundingBox();
        expect(name?.height).toBeGreaterThan(30);
        expect(name?.height).toBeLessThan(42);
      }
      // No record runs into the one beside it.
      const wide = await main(page)
        .locator('li')
        .evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth).length);
      expect(wide).toBe(0);
      for (const target of await page.locator('main a, main button').all()) {
        const box = await target.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
        expect(box?.width).toBeGreaterThanOrEqual(44);
      }
    }

    // The i is beside what it explains, on its line.
    const label = await page.getByText('Gesch. 1RM').boundingBox();
    const info = await page.getByRole('button', { name: /^Over Geschatte 1RM/ }).boundingBox();
    if (!label || !info) throw new Error('No estimate.');
    expect(label.height).toBeLessThan(20);
    expect(info.x - (label.x + label.width)).toBeLessThan(0);

    // No figure runs into the next, or out of its column.
    const overflowing = await main(page)
      .getByRole('listitem')
      .locator('div')
      .evaluateAll((cells) => cells.filter((c) => c.scrollWidth > c.clientWidth).length);
    expect(overflowing).toBe(0);
    // The estimates are under their label, and the stars under how many there are.
    const estimate = await recordsOf(page, bench).getByText('230.4', { exact: true }).boundingBox();
    expect(Math.abs((estimate?.x ?? 0) - label.x)).toBeLessThanOrEqual(1);
    const chosen = await page.getByText('3/3', { exact: true }).boundingBox();
    const icon = await star(page, bench, 'nl').locator('svg').boundingBox();
    if (!chosen || !icon) throw new Error('No stars.');
    const beside = icon.x + icon.width / 2 - (chosen.x + chosen.width / 2);
    expect(Math.abs(beside)).toBeLessThanOrEqual(1);
    // Each star is in the middle of its row.
    for (const item of await main(page).getByRole('listitem').all()) {
      const whole = await item.boundingBox();
      const icon = await item.getByRole('button').locator('svg').boundingBox();
      if (!whole || !icon) throw new Error('No row.');
      const off = icon.y + icon.height / 2 - (whole.y + whole.height / 2);
      expect(Math.abs(off)).toBeLessThanOrEqual(1);
    }
    // The stars are apart from the names and figures, and from each other.
    const stars = await main(page)
      .getByRole('button', { name: /als favoriet$/ })
      .all();
    const boxes = await Promise.all(stars.map((one) => one.boundingBox()));
    boxes.forEach((box, n) => {
      const before = boxes[n - 1];
      if (box && before) expect(box.y).toBeGreaterThanOrEqual(before.y + before.height);
    });
  });
}
