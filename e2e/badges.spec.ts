import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { announceOnline } from './online.ts';

// Future 10: badges. The rows come from a list of the test's own, except where the device's own
// changes are tested; the exercises are the server's.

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

type Lifted = [weightKg: number, reps: number];

async function createExercise(request: APIRequestContext, name: string) {
  const exercise = { id: randomUUID(), name: `${name} ${randomUUID().slice(0, 8)}` };
  expect((await request.post('/api/exercises', { data: exercise })).ok()).toBe(true);
  return exercise;
}

/** A completed workout of an hour. */
const row = (
  startedAt: string,
  lifts: [exercise: { id: string }, ...sets: Lifted[]][],
  volumeKg = 1000,
) => ({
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
  volumeKg,
});

/** Answers the rows with these, whatever the server has (one page load per tab, see records). */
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
/** The link that the badges on Progress are, with them as they are spoken. */
const recent = (page: Page, name: string | RegExp = /^Badges/) =>
  main(page).getByRole('link', { name });
const badgeRow = (page: Page, name: string) =>
  main(page).getByRole('listitem').filter({ hasText: name });

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

/**
 * A bench press done three times and pull-ups twice: Stronger for the pull-ups on 1 March; volume,
 * a record beaten and Stronger for the bench on 1 February; the first workout on 5 January.
 */
async function season(request: APIRequestContext) {
  const bench = await createExercise(request, 'A bench');
  const pullUp = await createExercise(request, 'B pull-up');
  const rows = [
    row('2027-01-05T17:00:00Z', [[bench, [80, 5]]]),
    row(
      '2027-02-01T17:00:00Z',
      [
        [bench, [90, 5]],
        [pullUp, [0, 10]],
      ],
      12_000,
    ),
    row('2027-03-01T17:00:00Z', [[pullUp, [0, 12]]]),
  ];
  return { bench, pullUp, rows };
}

test('Progress shows the 3 most recent badges, which open all of them', async ({
  page,
  request,
}) => {
  const { bench, pullUp, rows } = await season(request);
  await withRows(page, rows);
  await page.goto('/');
  await tab(page, 'Progress').click();

  await expect(recent(page)).toHaveAccessibleName(
    `Badges Stronger: ${pullUp.name}: +10%, 1 Mar. Volume: 10 000 kg, 1 Feb. Records beaten: 1 record, 1 Feb.`,
  );
  const shown = main(page).getByRole('region', { name: 'Badges' }).locator('li');
  await expect(shown).toHaveText([
    `Stronger: ${pullUp.name}+10%1 Mar`,
    'Volume10 000 kg1 Feb',
    'Records beaten1 record1 Feb',
  ]);

  await recent(page).click();
  await expect(page).toHaveURL(/\/badges$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Badges' })).toBeVisible();
  await expect(tab(page, 'Progress')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('navigation').locator('a[href="/badges"]')).toHaveCount(0);

  await expect(main(page).getByRole('heading', { level: 2 })).toHaveText([
    'Earned · 5',
    'To earn · 1',
  ]);
  await expect(main(page).getByRole('listitem')).toHaveText([
    `Stronger: ${pullUp.name}, 1 of 4 tiers.1/4+10% · 1 Mar12 of 13 reps · from 10 reps`,
    'Volume, 1 of 7 tiers.1/710 000 kg · 1 Feb14 000 of 50 000 kg',
    'Records beaten, 1 of 7 tiers.1/71 record · 1 Feb2 of 5 records',
    `Stronger: ${bench.name}, 1 of 4 tiers.1/4+10% · 1 Feb90 of 100 kg · from 80 kg`,
    'Workouts, 1 of 8 tiers.1/81 workout · 5 Jan3 of 10 workouts',
    'Time, 0 of 6 tiers.0/63 of 10 h',
  ]);

  await main(page).getByRole('link', { name: 'Progress' }).click();
  await expect(page).toHaveURL(/\/progress$/);
});

test('in pounds and in Dutch', async ({ page, request }) => {
  const { bench, pullUp, rows } = await season(request);
  await request.patch('/api/settings', { data: { weightUnit: 'lb', language: 'nl' } });
  await withRows(page, rows);
  await page.goto('/progress');

  await expect(recent(page)).toHaveAccessibleName(
    `Badges Sterker: ${pullUp.name}: +10%, 1 mrt. Volume: 22 046 lb, 1 feb. Records verbeterd: 1 record, 1 feb.`,
  );
  await recent(page).click();
  await expect(main(page).getByRole('heading', { level: 2 })).toHaveText([
    'Behaald · 5',
    'Nog te behalen · 1',
  ]);
  await expect(badgeRow(page, `Sterker: ${pullUp.name}`)).toContainText(
    '12 van 13 herh. · vanaf 10 herh.',
  );
  // 100 kg rounded up: what is shown is enough.
  await expect(badgeRow(page, `Sterker: ${bench.name}`)).toContainText(
    '198.42 van 220.47 lb · vanaf 176.37 lb',
  );
  await expect(badgeRow(page, 'Trainingen')).toContainText('1 training · 5 jan3 van 10 trainingen');
  await expect(badgeRow(page, 'Tijd')).toContainText('0 van 6 niveaus');
});

test('says so when there are no badges yet, or they are not known', async ({ page, request }) => {
  await withRows(page, []);
  await page.goto('/badges');
  await expect(page.getByRole('heading', { name: 'No badges yet' })).toBeVisible();
  await expectAccessible(page);

  // Rows of the version before Future 9, which don't say what was lifted.
  const bench = await createExercise(request, 'A bench');
  const old = row('2027-03-01T17:00:00Z', [[bench, [50, 5]]]);
  const context = await page.context().browser()?.newContext();
  if (!context) throw new Error('No browser.');
  const app = await context.newPage();
  await withRows(app, [{ ...old, lifts: undefined }]);
  await app.goto(`${new URL(page.url()).origin}/badges`);
  await expect(app.getByText("The badges couldn't be loaded.")).toBeVisible();
  await expect(main(app).getByRole('listitem')).toHaveCount(0);
  await context.close();
});

test('a badge follows a workout finished and deleted with the server unreachable', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60_000);
  const bench = await createExercise(request, 'A bench');
  await workoutOnServer(request, bench, '2026-10-01T08:00:00Z', [[80, 5]]);
  const current = await workoutOnServer(request, bench, new Date().toISOString(), [[90, 5]], true);
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  const stronger = (app: Page) => badgeRow(app, `Stronger: ${bench.name}`);
  const toEarn = (app: Page) =>
    main(app)
      .getByRole('region', { name: /^To earn/ })
      .getByRole('listitem');

  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Resume workout' })).toBeVisible();
  await tab(page, 'Progress').click();
  await recent(page).click();
  await expect(stronger(page)).toContainText('0/480 of 88 kg · from 80 kg');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);

  serverDown = true;
  await page.close();
  const app = await context.newPage();
  await app.goto('/');
  await app.getByRole('button', { name: 'Resume workout' }).click();
  await app.getByRole('button', { name: 'Finish workout' }).click();
  await expect(app).toHaveURL(/:\d+\/$/);
  await tab(app, 'Progress').click();
  await recent(app).click();
  await expect(stronger(app)).toContainText('1/4+10% · ');
  await expect(toEarn(app).filter({ hasText: bench.name })).toHaveCount(0);

  await app.goto(`/workouts/${current}`);
  await app.getByRole('button', { name: 'Delete workout' }).click();
  await app.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(app).toHaveURL(/\/history$/);
  // The address changes before the navigation is done: a jump away now could be interrupted by it.
  await expect(app.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await app.goto('/badges');
  await expect(toEarn(app).filter({ hasText: bench.name })).toContainText('80 of 88 kg');

  serverDown = false;
  await announceOnline(app);
  await expect
    .poll(
      async () => {
        const res = await request.get('/api/workouts/rows');
        const { workouts } = (await res.json()) as { workouts: { id: string }[] };
        return workouts.some(({ id }) => id === current);
      },
      { timeout: 20_000 },
    )
    .toBe(false);
  await expect(app.getByText(/waiting to sync/)).toHaveCount(0);
  await expect(stronger(app)).toContainText('0/480 of 88 kg');
});

for (const theme of ['dark', 'light']) {
  test(`is accessible in the ${theme} theme, and fits 320 px in Dutch`, async ({
    page,
    request,
  }) => {
    const long = await createExercise(request, `A ${'weightlifting'.repeat(5)}`);
    const { rows } = await season(request);
    await request.patch('/api/settings', { data: { theme, language: 'nl', weightUnit: 'lb' } });
    await withRows(page, [
      ...rows,
      row('2027-03-05T17:00:00Z', [[long, [498.9516, 999]]], 2_400_000),
      row('2027-03-06T17:00:00Z', [[long, [998.9516, 999]]]),
    ]);
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/progress');
    for (const path of ['/progress', '/badges']) {
      if (path === '/badges') await recent(page).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByText(long.name).first()).toBeVisible();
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
      // Nothing runs into what is beside it; a cut-off name's ellipsis has its padding to be in.
      const wide = await main(page)
        .locator('li, li div')
        .evaluateAll(
          (all) =>
            all.filter((el) => {
              const room = el.classList.contains('line-clamp-2') ? 4 : 0;
              return el.scrollWidth - el.clientWidth > room;
            }).length,
        );
      expect(wide).toBe(0);
      for (const target of await page.locator('main a, main button').all()) {
        const box = await target.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
        expect(box?.width).toBeGreaterThanOrEqual(44);
      }
    }
    // The tiers reached stay on the name's first line, at the right.
    const strongest = badgeRow(page, `Sterker: ${long.name}`);
    const count = await strongest.getByText('4/4', { exact: true }).boundingBox();
    const name = await strongest.getByText(`Sterker: ${long.name}`).boundingBox();
    if (!count || !name) throw new Error('No badge.');
    expect(count.x).toBeGreaterThan(name.x + name.width - 1);
    expect(count.y).toBeLessThan(name.y + 20);
    await expect(strongest).toContainText('Alle niveaus behaald');
  });
}
