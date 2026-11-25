import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { announceOnline } from './online.ts';
import { GUARD_MS } from './start.ts';
import { settled } from './settled.ts';

// Future 6: a workout from a routine.

const unique = (base: string) => `${base} ${randomUUID().slice(0, 8)}`;
const DEFAULTS = { weightUnit: 'kg', effortUnit: 'rir', theme: 'dark', language: 'en' };
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const EVERY_DAY = { kind: 'weekdays', days: [1, 2, 3, 4, 5, 6, 7] };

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
  await request.patch('/api/settings', { data: DEFAULTS });
});

type SetRow = [weightKg: number | null, reps: number, rir: number | null];

async function createExercise(request: APIRequestContext, base: string) {
  const id = randomUUID();
  const name = unique(base);
  expect((await request.post('/api/exercises', { data: { id, name } })).ok()).toBe(true);
  return { id, name };
}

const withIds = (sets: SetRow[]) =>
  sets.map(([weightKg, reps, rir]) => ({ id: randomUUID(), weightKg, reps, rir }));

/** A routine through the API. */
async function makeRoutine(
  request: APIRequestContext,
  content: { exerciseId: string; sets: SetRow[] }[],
  { name = unique('Push day'), schedule }: { name?: string; schedule?: object } = {},
) {
  const id = randomUUID();
  await request.post('/api/routines', { data: { id, name } });
  for (const { exerciseId, sets } of content) {
    const res = await request.post(`/api/routines/${id}/exercises`, {
      data: { id: randomUUID(), exerciseId, sets: withIds(sets) },
    });
    expect(res.ok()).toBe(true);
  }
  if (schedule) await request.patch(`/api/routines/${id}`, { data: { schedule } });
  return { id, name };
}

/** A finished workout of two days ago, through the API. */
async function doneBefore(request: APIRequestContext, exerciseId: string, sets: SetRow[]) {
  const id = randomUUID();
  const weId = randomUUID();
  const started = Date.now() - 2 * 24 * 3_600_000;
  await request.post('/api/workouts', {
    data: { id, startedAt: new Date(started).toISOString(), timezone: 'Europe/Amsterdam' },
  });
  await request.post(`/api/workouts/${id}/exercises`, { data: { id: weId, exerciseId } });
  for (const set of withIds(sets)) {
    await request.post(`/api/workout-exercises/${weId}/sets`, { data: set });
  }
  const end = new Date(started + 50_000).toISOString();
  expect((await request.patch(`/api/workouts/${id}`, { data: { endedAt: end } })).ok()).toBe(true);
}

interface ServerWorkout {
  id: string;
  endedAt: string | null;
  routine: { id: string | null; name: string } | null;
  exercises: {
    name: string;
    sets: { weightKg: number; reps: number; rir: number | null }[];
    plannedSets: { weightKg: number | null; reps: number; rir: number | null }[];
  }[];
}

async function activeOnServer(request: APIRequestContext) {
  const res = await request.get('/api/workouts/active');
  return ((await res.json()) as { workout: ServerWorkout | null }).workout;
}

const figures = (sets: { weightKg: number | null; reps: number; rir: number | null }[]) =>
  sets.map((s) => `${String(s.weightKg ?? '-')}x${String(s.reps)}@${String(s.rir ?? '-')}`);

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const weight = (page: Page) => page.getByRole('textbox', { name: /^Weight/ });
const openName = (page: Page) => page.getByRole('list').getByRole('heading', { level: 2 });
const progressBar = (page: Page) => page.getByRole('progressbar', { name: 'Planned sets' });
/** The set cells of the open exercise, the Now cell included. */
const cells = (page: Page, name: string) =>
  page.getByRole('region', { name }).locator('.grid-cols-4 > *');

async function expectProgress(page: Page, text: string) {
  await expect(progressBar(page)).toHaveAttribute('aria-valuetext', text);
}

async function expectAccessible(page: Page) {
  await settled(page);
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

async function startFromScreen(page: Page, routine: { id: string; name: string }) {
  await page.goto(`/routines/${routine.id}`);
  await button(page, 'Start workout').click();
  await expect(page).toHaveURL(/\/workout$/);
  await expect(page.getByRole('heading', { level: 1, name: routine.name })).toBeVisible();
}

test('logs a workout from a routine against its plan', async ({ page, request }) => {
  const bench = await createExercise(request, 'Bench press');
  const press = await createExercise(request, 'Overhead press');
  const raise = await createExercise(request, 'Lateral raise');
  await doneBefore(request, press.id, [
    [40, 10, 3],
    [42.5, 9, 1],
  ]);
  const routine = await makeRoutine(request, [
    {
      exerciseId: bench.id,
      sets: [
        [60, 12, 3],
        [80, 8, 2],
      ],
    },
    {
      exerciseId: press.id,
      sets: [
        [null, 8, 2],
        [null, 8, null],
        [null, 6, null],
      ],
    },
    { exerciseId: raise.id, sets: [[8, 15, null]] },
  ]);

  await startFromScreen(page, routine);

  // Everything planned is listed, the first exercise open on its plan.
  await expect(openName(page)).toHaveText(bench.name);
  await expect(
    button(page, `${press.name} 3 sets planned · 40 × 8, 42.5 × 8, 42.5 × 6`),
  ).toBeVisible();
  await expect(button(page, `${raise.name} 1 set planned · 8 × 15`)).toBeVisible();
  await expect(cells(page, bench.name)).toHaveText([
    'Now60 × 12Set 1',
    'Set 2, planned: 80 × 8, RIR 2',
  ]);
  await expectProgress(page, '0 of 6');
  await expectAccessible(page);

  // Logged as planned: one tap a set. The tick waits for all planned sets.
  await button(page, 'Log set 1').click();
  await expect(cells(page, bench.name)).toHaveText(['Set 1: 60 × 12, RIR 3', 'Now80 × 8Set 2']);
  await expectProgress(page, '1 of 6');
  await button(page, 'Log set 2').click();
  await expect(cells(page, bench.name)).toHaveText([
    'Set 1: 60 × 12, RIR 3',
    'Set 2: 80 × 8, RIR 2',
    'Add set',
  ]);
  await expect(openName(page)).toHaveText(bench.name);
  await expect(weight(page)).toHaveCount(0);

  // One more than planned copies the last one, and doesn't count.
  await button(page, `Add set to ${bench.name}`).click();
  await expect(button(page, 'Log set 3')).toBeFocused();
  await expect(weight(page)).toHaveValue('80');
  await button(page, 'Log set 3').click();
  await expect(cells(page, bench.name)).toHaveCount(4);
  await expectProgress(page, '2 of 6');

  // On to the next, with focus.
  await button(page, `Next: ${press.name}`).click();
  await expect(openName(page)).toHaveText(press.name);
  await expect(openName(page)).toBeFocused();
  await expect(button(page, `${bench.name} 3 sets · top 80 × 8 Done`)).toBeVisible();

  // Open weights follow last time, until today's is different.
  await expect(weight(page)).toHaveValue('40');
  await button(page, 'Log set 1').click();
  await expect(cells(page, press.name)).toHaveText([
    'Set 1: 40 × 8, RIR 2',
    'Now42.5 × 8Set 2',
    'Set 3, planned: 42.5 × 6',
  ]);
  await button(page, 'Increase weight').click();
  await button(page, 'Log set 2').click();
  await expect(cells(page, press.name).last()).toHaveText('Now45 × 6Set 3');

  // Half done, another exercise opened by hand: no tick yet.
  await button(page, new RegExp(`^.?${raise.name}`)).click();
  await expect(button(page, `${press.name} 2 of 3 sets · top 45 × 8`)).toBeVisible();
  await button(page, 'Log set 1').click();
  await expect(button(page, `Next: ${press.name}`)).toBeVisible();
  await button(page, `Next: ${press.name}`).click();
  await button(page, 'Log set 3').click();
  await expectProgress(page, '6 of 6');

  // Nothing left: finishing is the one thing to do.
  await expect(button(page, /^Next/)).toHaveCount(0);
  await expect(button(page, 'Finish workout')).toHaveClass(/bg-orange/);
  await expectAccessible(page);

  await expect
    .poll(async () => (await activeOnServer(request))?.exercises.at(1)?.sets.length)
    .toBe(3);
  const onServer = await activeOnServer(request);
  expect(onServer?.routine).toEqual({ id: routine.id, name: routine.name });
  expect(onServer?.exercises.map((e) => [e.name, figures(e.sets), figures(e.plannedSets)])).toEqual(
    [
      [bench.name, ['60x12@3', '80x8@2', '80x8@2'], ['60x12@3', '80x8@2']],
      [press.name, ['40x8@2', '45x8@1', '45x6@1'], ['-x8@2', '-x8@-', '-x6@-']],
      [raise.name, ['8x15@-'], ['8x15@-']],
    ],
  );

  // A reload changes nothing.
  await page.reload();
  await expectProgress(page, '6 of 6');
  await button(page, 'Finish workout').click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await page.waitForTimeout(GUARD_MS);
  await page.getByRole('link', { name: 'All history' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  const row = page.locator(`a[href="/workouts/${String(onServer?.id)}"]`);
  await expect(row).toContainText(` · ${routine.name}`);
  await expect(row).toContainText('3 exercises · 7 sets');
  await row.click();
  await expect(page.getByText(routine.name, { exact: true })).toBeVisible();
  await expectAccessible(page);
});

test('starts from Home, with the routines planned for today first', async ({ page, request }) => {
  const dip = await createExercise(request, 'Dip');
  const sets: SetRow[] = [[0, 10, null]];
  const content = [{ exerciseId: dip.id, sets }];
  const any = await makeRoutine(request, content, { name: unique('Arms') });
  const today = await makeRoutine(request, content, {
    name: unique('Push'),
    schedule: EVERY_DAY,
  });
  await makeRoutine(request, [], { name: unique('Empty') });

  await page.goto('/');
  await button(page, 'Start workout').click();
  const dialog = page.getByRole('dialog', { name: 'Start workout' });
  await expect(dialog.getByRole('listitem')).toHaveText([
    `${today.name} Planned today · 1 exercise · 1 set`,
    /^Free-form workout/,
    `${any.name} 1 exercise · 1 set`,
  ]);
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(button(page, 'Start workout')).toBeFocused();
  await button(page, 'Start workout').click();
  await dialog.getByRole('button', { name: today.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: today.name })).toBeVisible();

  // One workout at a time: everywhere else it is the one to resume.
  await page.goto(`/routines/${any.id}`);
  await expect(button(page, 'Start workout')).toHaveCount(0);
  await button(page, 'Resume workout').click();
  await expect(page.getByRole('heading', { level: 1, name: today.name })).toBeVisible();

  // An exercise added on the way isn't planned: no segment, and the tick from its first set.
  await page.goto('/');
  await expect(button(page, 'Resume workout')).toBeVisible();
  await expect(button(page, /^Start/)).toHaveCount(0);
  await button(page, 'Resume workout').click();
  await button(page, 'Add exercise').click();
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  const extra = unique('Curl');
  await picker.getByRole('textbox', { name: 'Search or create' }).fill(extra);
  await picker.getByRole('button', { name: `Create “${extra}”` }).click();
  await expect(openName(page)).toHaveText(extra);
  await button(page, 'Log set 1').click();
  await button(page, new RegExp(`^.?${dip.name}`)).click();
  await expect(button(page, `${extra} 1 set · top 0 × 8 Done`)).toBeVisible();
  await expectProgress(page, '0 of 1');
});

test('a routine without exercises cannot be started', async ({ page, request }) => {
  const empty = await makeRoutine(request, []);

  await page.goto(`/routines/${empty.id}`);

  await expect(page.getByText('No exercises yet')).toBeVisible();
  await expect(button(page, 'Start workout')).toHaveCount(0);
  await page.goto('/');
  await expect(button(page, 'Start workout')).toBeEnabled();
  // Nothing to choose from: it starts a free-form workout at once.
  await expect(button(page, 'Start workout')).not.toHaveAttribute('aria-haspopup');
});

test('a deleted set is planned again', async ({ page, request }) => {
  const squat = await createExercise(request, 'Squat');
  const routine = await makeRoutine(request, [
    {
      exerciseId: squat.id,
      sets: [
        [100, 5, 2],
        [110, 3, 1],
      ],
    },
  ]);
  await startFromScreen(page, routine);
  await button(page, 'Log set 1').click();
  await button(page, 'Log set 2').click();
  await expect(cells(page, squat.name).last()).toHaveText('Add set');

  // One more set, deleted again: it isn't asked for any more.
  await button(page, `Add set to ${squat.name}`).click();
  await button(page, 'Log set 3').click();
  await button(page, /^Set 3[^0-9]/).click();
  await page
    .getByRole('dialog', { name: 'Edit set 3' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(cells(page, squat.name)).toHaveCount(3);
  await expect(cells(page, squat.name).last()).toHaveText('Add set');

  await button(page, /^Set 2[^0-9]/).click();
  await page
    .getByRole('dialog', { name: 'Edit set 2' })
    .getByRole('button', { name: 'Delete' })
    .click();

  await expect(cells(page, squat.name)).toHaveText(['Set 1: 100 × 5, RIR 2', 'Now110 × 3Set 2']);
  await expectProgress(page, '1 of 2');
  await expect(button(page, 'Finish workout')).not.toHaveClass(/bg-orange/);
});

test('tapping the last Log set twice neither logs into another exercise nor finishes', async ({
  page,
  request,
}) => {
  const squat = await createExercise(request, 'Squat');
  const curl = await createExercise(request, 'Leg curl');
  const sets: SetRow[] = [[50, 8, null]];
  const routine = await makeRoutine(request, [
    { exerciseId: squat.id, sets },
    { exerciseId: curl.id, sets },
  ]);
  await startFromScreen(page, routine);

  // Wherever the second tap lands once the first has changed the page.
  const doubleTap = async () => {
    const box = await button(page, 'Log set 1').boundingBox();
    if (!box) throw new Error('Log set 1 is not on the screen');
    const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
    await page.mouse.click(...at);
    await expect(button(page, 'Log set 1')).toHaveCount(0);
    await page.mouse.click(...at);
  };

  await doubleTap();
  await page.waitForTimeout(300);
  await expectProgress(page, '1 of 2');
  await page.goto('/workout');
  await expect(openName(page)).toHaveText(curl.name);

  // After the last planned set, Finish is the button that moves up: tapped in the first frame in
  // which Log set is gone. A tap meant for it works.
  await page.evaluate(async () => {
    const find = (name: string) =>
      [...document.querySelectorAll('button')].find((b) => b.textContent === name);
    find('Log set 1')?.click();
    while (find('Log set 1')) await new Promise(requestAnimationFrame);
    find('Finish workout')?.click();
  });
  await expectProgress(page, '2 of 2');
  await expect(page).toHaveURL(/\/workout$/);
  await page.waitForTimeout(700);
  await button(page, 'Finish workout').click();
  await expect(page).toHaveURL(/:\d+\/$/);
});

test('keeps its plan when the routine changes or is deleted', async ({ page, request }) => {
  const row = await createExercise(request, 'Row');
  const routine = await makeRoutine(request, [{ exerciseId: row.id, sets: [[60, 10, 2]] }]);
  await startFromScreen(page, routine);
  await expect.poll(async () => (await activeOnServer(request))?.exercises.length).toBe(1);

  await request.patch(`/api/routines/${routine.id}`, { data: { name: 'Renamed' } });
  await request.delete(`/api/routines/${routine.id}`);
  await page.reload();

  await expect(page.getByRole('heading', { level: 1, name: routine.name })).toBeVisible();
  await expect(cells(page, row.name)).toHaveText(['Now60 × 10Set 1']);
  expect((await activeOnServer(request))?.routine).toEqual({ id: null, name: routine.name });
});

test('works with the server unreachable, also when the routine is deleted meanwhile', async ({
  page,
  request,
}) => {
  const pull = await createExercise(request, 'Pull-up');
  const curl = await createExercise(request, 'Curl');
  const routine = await makeRoutine(request, [
    {
      exerciseId: pull.id,
      sets: [
        [0, 8, 2],
        [0, 6, 1],
      ],
    },
    { exerciseId: curl.id, sets: [[20, 12, null]] },
  ]);
  await page.goto('/');
  await expect(button(page, 'Start workout')).toBeEnabled();

  await page.route('**/api/**', (route) => route.abort());
  await button(page, 'Start workout').click();
  await page
    .getByRole('dialog', { name: 'Start workout' })
    .getByRole('button', { name: routine.name })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: routine.name })).toBeVisible();
  await button(page, 'Log set 1').click();
  await expectProgress(page, '1 of 3');

  // Reopened, still unreachable.
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: routine.name })).toBeVisible();
  await expect(cells(page, pull.name)).toHaveText(['Set 1: 0 × 8, RIR 2', 'Now0 × 6Set 2']);
  await expectProgress(page, '1 of 3');

  await request.delete(`/api/routines/${routine.id}`);
  await page.unroute('**/api/**');
  await announceOnline(page);

  await expect
    .poll(async () => (await activeOnServer(request))?.exercises.map((e) => figures(e.sets)))
    .toEqual([['0x8@2'], []]);
  const synced = await activeOnServer(request);
  expect(synced?.routine).toEqual({ id: null, name: routine.name });
  expect(synced?.exercises.map((e) => figures(e.plannedSets))).toEqual([
    ['0x8@2', '0x6@1'],
    ['20x12@-'],
  ]);
  await expect(page.getByText(/couldn't be saved/)).toHaveCount(0);
  await expectProgress(page, '1 of 3');
});

test('a set added afterwards starts from the plan, and what nobody did is not counted', async ({
  page,
  request,
}) => {
  const bench = await createExercise(request, 'Bench press');
  const fly = await createExercise(request, 'Fly');
  const routine = await makeRoutine(request, [
    {
      exerciseId: bench.id,
      sets: [
        [80, 8, 2],
        [70, 10, 3],
      ],
    },
    { exerciseId: fly.id, sets: [[12, 15, null]] },
  ]);
  await startFromScreen(page, routine);
  await button(page, 'Log set 1').click();
  await expectProgress(page, '1 of 3');
  await button(page, 'Finish workout').click();
  await expect(page).toHaveURL(/:\d+\/$/);

  const row = page.getByRole('link', { name: new RegExp(routine.name) });
  await expect(row).toContainText('1 exercise · 1 set');
  await page.waitForTimeout(GUARD_MS);
  await row.click();
  await button(page, `Add set to ${bench.name}`).click();
  const dialog = page.getByRole('dialog', { name: 'Add set 2' });
  await expect(dialog.getByRole('textbox', { name: /^Weight/ })).toHaveValue('70');
  await expect(dialog.getByRole('textbox', { name: 'Reps', exact: true })).toHaveValue('10');
});

test('follows the units, the effort unit, the language and the theme, and fits 320 px', async ({
  page,
  request,
}) => {
  const press = await createExercise(request, 'Incline dumbbell bench press with a long name');
  const other = await createExercise(request, 'Row');
  // Exactly 45 lb.
  const sets: SetRow[] = [
    [20.4117, 8, 2],
    [20.4117, 8, 2],
    [20.4117, 6, null],
  ];
  const routine = await makeRoutine(
    request,
    [
      { exerciseId: press.id, sets },
      { exerciseId: other.id, sets },
    ],
    { name: 'Bovenlichaam-' + 'x'.repeat(60) },
  );
  await request.patch('/api/settings', {
    data: { weightUnit: 'lb', effortUnit: 'rpe', theme: 'light', language: 'nl' },
  });
  await page.setViewportSize({ width: 320, height: 640 });
  const sideways = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );

  await page.goto('/');
  await button(page, 'Training starten').click();
  expect(await sideways()).toBe(false);
  await page
    .getByRole('dialog', { name: 'Training starten' })
    .getByRole('button', { name: routine.name })
    .click();
  await expect(cells(page, press.name)).toHaveText([
    'Nu45 × 8Set 1',
    'Set 2, gepland: 45 × 8, RPE 8',
    'Set 3, gepland: 45 × 6',
  ]);
  await expect(button(page, `${other.name} 3 sets gepland · 45 × 8, 45 × 6`)).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Geplande sets' })).toHaveAttribute(
    'aria-valuetext',
    '0 van 6',
  );
  expect(await sideways()).toBe(false);
  await expectAccessible(page);

  for (const n of [1, 2, 3]) await button(page, `Set ${String(n)} vastleggen`).click();
  await expect(button(page, `Volgende: ${other.name}`)).toBeVisible();
  expect(await sideways()).toBe(false);
  await expectAccessible(page);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main a')]
      .map((el) => ({ text: el.textContent, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
      .map(({ text }) => text),
  );
  expect(small).toEqual([]);
});
