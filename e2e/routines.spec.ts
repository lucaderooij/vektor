import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { announceOnline } from './online.ts';

// Future 5: the routine builder.

const unique = (base: string) => `${base} ${randomUUID().slice(0, 8)}`;
const DEFAULTS = { weightUnit: 'kg', effortUnit: 'rir', theme: 'dark', language: 'en' };
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

interface ServerRoutine {
  id: string;
  name: string;
  schedule: Record<string, unknown>;
  exercises: {
    name: string;
    sets: { weightKg: number | null; reps: number; rir: number | null }[];
  }[];
}

async function listRoutines(request: APIRequestContext) {
  const res = await request.get('/api/routines');
  return ((await res.json()) as { routines: ServerRoutine[] }).routines;
}

/** The server's copy of a routine, e.g. "Bench: 80x8@2 -x6@-" per exercise, in order. */
async function onServer(request: APIRequestContext, name: string) {
  const routine = (await listRoutines(request)).find((r) => r.name === name);
  return routine?.exercises.map((e) =>
    [
      `${e.name}:`,
      ...e.sets.map(
        (s) => `${String(s.weightKg ?? '-')}x${String(s.reps)}@${String(s.rir ?? '-')}`,
      ),
    ].join(' '),
  );
}

test.beforeEach(async ({ request }) => {
  for (const { id } of await listRoutines(request)) await request.delete(`/api/routines/${id}`);
  await request.patch('/api/settings', { data: DEFAULTS });
});

test.afterEach(async ({ request }) => {
  await request.patch('/api/settings', { data: DEFAULTS });
});

async function createExercise(request: APIRequestContext, name: string) {
  const id = randomUUID();
  const res = await request.post('/api/exercises', { data: { id, name } });
  expect(res.ok()).toBe(true);
  return id;
}

type SetRow = [weightKg: number | null, reps: number, rir: number | null];

/** A routine through the API. */
async function makeRoutine(
  request: APIRequestContext,
  name: string,
  content: { exerciseId: string; sets: SetRow[] }[] = [],
) {
  const id = randomUUID();
  await request.post('/api/routines', { data: { id, name } });
  for (const { exerciseId, sets } of content) {
    const res = await request.post(`/api/routines/${id}/exercises`, {
      data: {
        id: randomUUID(),
        exerciseId,
        sets: sets.map(([weightKg, reps, rir]) => ({ id: randomUUID(), weightKg, reps, rir })),
      },
    });
    expect(res.ok()).toBe(true);
  }
  return id;
}

const field = (page: Page, name: RegExp | string) => page.getByRole('textbox', { name });
const section = (page: Page, name: string) => page.getByRole('region', { name });
const cells = (page: Page, name: string) =>
  section(page, name).getByRole('button', { name: /^Set \d/ });
const dialog = (page: Page, name: string | RegExp) => page.getByRole('dialog', { name });
const repeatRow = (page: Page) => page.getByRole('button', { name: /^Repeat/ });

async function addExercise(page: Page, name: string, choice = name) {
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const picker = dialog(page, 'Add exercise');
  await picker.getByRole('textbox', { name: 'Search or create' }).fill(name);
  await picker.getByRole('button', { name: choice, exact: true }).click();
  await expect(picker).toBeHidden();
}

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

async function expectTargets(page: Page) {
  // Links inside text, and the hidden radios and checkboxes behind a label, have no own target.
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main a, main label:has(input)')]
      // The steppers are the workout's: 44 px on the owner's phone, 43 on one 360 px wide.
      .filter((el) => !/^(Increase|Decrease) /.test(el.getAttribute('aria-label') ?? ''))
      .map((el) => ({ text: el.textContent, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
      .map(({ text, box }) => `${text} ${String(box.width)}x${String(box.height)}`),
  );
  expect(small).toEqual([]);
}

test('builds a routine and keeps it', async ({ page, request }) => {
  const bench = unique('Bench press');
  const row = unique('Row');
  const name = unique('Push day');
  await createExercise(request, bench);

  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Routines' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Routines' })).toBeVisible();
  await expect(page.getByText('No routines yet')).toBeVisible();
  // Adding without a name points at the field.
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(field(page, 'New routine')).toBeFocused();
  await field(page, 'New routine').fill(`  ${name} `);
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  // It opens, empty.
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('No exercises yet')).toBeVisible();
  await addExercise(page, bench);
  await addExercise(page, row, `Create “${row}”`);
  await expect(cells(page, bench)).toHaveText(['Set 1: 8 reps', 'Set 2: 8 reps', 'Set 3: 8 reps']);

  // All sets are equal, so one change is offered for all of them.
  await cells(page, bench).nth(1).click();
  let edit = dialog(page, 'Edit set 2');
  await expect(edit.getByRole('checkbox', { name: 'Change all 3 sets' })).toBeChecked();
  await edit.getByRole('textbox', { name: /^Weight/ }).fill('80');
  await edit.getByRole('button', { name: 'Increase RIR' }).click();
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(edit).toBeHidden();
  await expect(cells(page, bench)).toHaveText([
    'Set 1: 80 × 8, RIR 2',
    'Set 2: 80 × 8, RIR 2',
    'Set 3: 80 × 8, RIR 2',
  ]);

  // One set only.
  await cells(page, bench).nth(0).click();
  edit = dialog(page, 'Edit set 1');
  await edit.getByRole('checkbox', { name: 'Change all 3 sets' }).uncheck();
  await edit.getByRole('textbox', { name: /^Weight/ }).fill('60');
  await edit.getByRole('textbox', { name: 'Reps', exact: true }).fill('12');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(cells(page, bench).first()).toHaveText('Set 1: 60 × 12, RIR 2');
  await expect(cells(page, bench).nth(1)).toHaveText('Set 2: 80 × 8, RIR 2');

  // They differ now: a change is for one set unless asked otherwise.
  await cells(page, bench).nth(2).click();
  edit = dialog(page, 'Edit set 3');
  await expect(edit.getByRole('checkbox', { name: 'Change all 3 sets' })).not.toBeChecked();
  await edit.getByRole('button', { name: 'Delete' }).click();
  await expect(cells(page, bench)).toHaveCount(2);

  // Back to an open weight: below 0 it is left open.
  await cells(page, bench).nth(1).click();
  edit = dialog(page, 'Edit set 2');
  await edit.getByRole('textbox', { name: /^Weight/ }).fill('');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(cells(page, bench).nth(1)).toHaveText('Set 2: 8 reps, RIR 2');

  await expect
    .poll(() => onServer(request, name))
    .toEqual([`${bench}: 60x12@2 -x8@2`, `${row}: -x8@- -x8@- -x8@-`]);
  await page.reload();
  await expect(cells(page, bench)).toHaveText(['Set 1: 60 × 12, RIR 2', 'Set 2: 8 reps, RIR 2']);
  await page.getByRole('link', { name: 'Routines' }).first().click();
  await expect(page.getByRole('link', { name: `${name} 2 exercises` })).toBeVisible();
});

test('adding sets quickly loses none, and the last set stays', async ({ page, request }) => {
  const squat = unique('Squat');
  const name = unique('Legs');
  const exerciseId = await createExercise(request, squat);
  const id = await makeRoutine(request, name, [{ exerciseId, sets: [[100, 5, 3]] }]);

  await page.goto(`/routines/${id}`);
  await cells(page, squat).first().click();
  const edit = dialog(page, 'Edit set 1');
  await expect(edit.getByRole('checkbox')).toHaveCount(0);
  await expect(edit.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await edit.getByRole('button', { name: 'Cancel' }).click();

  // Three taps within one frame, before anything is stored or drawn.
  await page.getByRole('button', { name: `Add set to ${squat}` }).evaluate((button) => {
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
  });
  await expect(cells(page, squat)).toHaveCount(4);
  await expect
    .poll(() => onServer(request, name))
    .toEqual([`${squat}: 100x5@3 100x5@3 100x5@3 100x5@3`]);

  // At 30 sets there is no more to add.
  const add = page.getByRole('button', { name: `Add set to ${squat}` });
  await add.evaluate((button) => {
    for (let i = 0; i < 40; i++) (button as HTMLButtonElement).click();
  });
  await expect(cells(page, squat)).toHaveCount(30);
  await expect(add).toHaveCount(0);
});

test('repeats on days of the week or every few days', async ({ page, request }) => {
  const name = unique('Arms');
  const id = await makeRoutine(request, name);

  await page.goto(`/routines/${id}`);
  await expect(repeatRow(page)).toHaveText("Repeat: Doesn't repeat");
  await repeatRow(page).click();
  const repeat = dialog(page, 'Repeat');

  // Days of the week need a day.
  await repeat.getByText('On days of the week').click();
  await repeat.getByRole('button', { name: 'Save' }).click();
  await expect(repeat.getByRole('alert')).toHaveText('Choose at least one day.');
  for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
    await repeat.getByText(day, { exact: true }).click();
  }
  await expect(repeat.getByRole('alert')).toHaveCount(0);
  await repeat.getByRole('button', { name: 'Save' }).click();
  await expect(repeat).toBeHidden();
  await expect(repeatRow(page)).toHaveText('Repeat: Every dayNext: today');

  await repeatRow(page).click();
  await repeat.getByText('Wed', { exact: true }).click();
  await repeat.getByText('Sun', { exact: true }).click();
  await repeat.getByRole('button', { name: 'Save' }).click();
  await expect(repeatRow(page)).toContainText('Mon, Tue, Thu, Fri, Sat');
  await expect
    .poll(async () => (await listRoutines(request))[0]?.schedule)
    .toEqual({ kind: 'weekdays', days: [1, 2, 4, 5, 6] });

  // Every 3 days, from tomorrow on the device's clock.
  const tomorrow = await page.evaluate(() => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  });
  await repeatRow(page).click();
  await repeat.getByText('Every few days').click();
  await repeat.getByLabel('Starting on').fill('');
  await repeat.getByRole('button', { name: 'Save' }).click();
  await expect(repeat.getByRole('alert')).toBeVisible();
  await repeat.getByLabel('Starting on').fill(tomorrow);
  await repeat.getByRole('button', { name: 'Increase number of days' }).click();
  await repeat.getByRole('button', { name: 'Save' }).click();
  await expect(repeatRow(page)).toHaveText('Repeat: Every 3 daysNext: tomorrow');
  await expect
    .poll(async () => (await listRoutines(request))[0]?.schedule)
    .toEqual({ kind: 'interval', everyDays: 3, startDate: tomorrow });
  await page.getByRole('link', { name: 'Routines' }).first().click();
  await expect(
    page.getByRole('link', { name: `${name} 0 exercises · Next: tomorrow` }),
  ).toBeVisible();

  await page.reload();
  await page.getByRole('link', { name: new RegExp(`^${name}`) }).click();
  await repeatRow(page).click();
  await repeat.getByText("Doesn't repeat").click();
  await repeat.getByRole('button', { name: 'Save' }).click();
  await expect(repeatRow(page)).toHaveText("Repeat: Doesn't repeat");
  await expect
    .poll(async () => (await listRoutines(request))[0]?.schedule)
    .toEqual({ kind: 'none' });
});

test('reorders, removes, renames and deletes', async ({ page, request }) => {
  const [bench, dip, fly] = [unique('Bench'), unique('Dip'), unique('Fly')];
  const name = unique('Push');
  const content: { exerciseId: string; sets: SetRow[] }[] = [];
  for (const exercise of [bench, dip, fly]) {
    content.push({ exerciseId: await createExercise(request, exercise), sets: [[null, 8, null]] });
  }
  const id = await makeRoutine(request, name, content);
  const names = async (routine: string) =>
    (await onServer(request, routine))?.map((e) => e.split(':')[0]);

  await page.goto(`/routines/${id}`);
  await page.getByRole('button', { name: 'Reorder exercises' }).click();
  const reorder = dialog(page, 'Reorder exercises');
  await reorder.getByRole('button', { name: `Move ${fly} up` }).click();
  await reorder.getByRole('button', { name: `Move ${fly} up` }).click();
  await reorder.getByRole('button', { name: 'Save' }).click();
  await expect(reorder).toBeHidden();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([fly, bench, dip]);
  await expect.poll(() => names(name)).toEqual([fly, bench, dip]);

  await page.getByRole('button', { name: `Remove ${bench}` }).click();
  const remove = dialog(page, `Remove ${bench}?`);
  await expect(remove.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await remove.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([fly, dip]);
  await expect.poll(() => names(name)).toEqual([fly, dip]);

  const renamed = unique('Pull');
  await page.getByRole('button', { name: 'Rename routine' }).click();
  const rename = dialog(page, 'Rename routine');
  await rename.getByRole('textbox', { name: 'Name' }).fill(' ');
  await expect(rename.getByRole('button', { name: 'Save' })).toBeDisabled();
  await rename.getByRole('textbox', { name: 'Name' }).fill(renamed);
  await rename.getByRole('textbox', { name: 'Name' }).press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: renamed })).toBeVisible();
  await expect.poll(() => names(renamed)).toEqual([fly, dip]);

  await page.getByRole('button', { name: 'Delete routine' }).click();
  const confirm = dialog(page, `Delete ${renamed}?`);
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/\/routines$/);
  await expect(page.getByText('No routines yet')).toBeVisible();
  await expect.poll(() => listRoutines(request)).toEqual([]);

  await page.goto(`/routines/${id}`);
  await expect(page.getByText("This routine doesn't exist.")).toBeVisible();
  await page.getByRole('link', { name: 'Back to Routines' }).click();
  await expect(page).toHaveURL(/\/routines$/);
});

test('follows the units, the effort unit and the language', async ({ page, request }) => {
  const squat = unique('Squat');
  const exerciseId = await createExercise(request, squat);
  const name = unique('Legs');
  const id = await makeRoutine(request, name, [{ exerciseId, sets: [[100, 5, 2]] }]);
  await request.patch(`/api/routines/${id}`, {
    data: { schedule: { kind: 'weekdays', days: [1, 4] } },
  });
  await request.patch('/api/settings', {
    data: { weightUnit: 'lb', effortUnit: 'rpe', language: 'nl' },
  });

  await page.goto(`/routines/${id}`);
  await expect(page.getByRole('button', { name: /^Set 1/ })).toHaveText('Set 1: 220.46 × 5, RPE 8');
  await expect(page.getByRole('button', { name: /^Herhalen/ })).toContainText('ma, do');

  // A weight typed in pounds shows the same again.
  await page.getByRole('button', { name: /^Set 1/ }).click();
  const edit = dialog(page, 'Set 1 bewerken');
  await edit.getByRole('textbox', { name: 'Gewicht (lb)' }).fill('225');
  await edit.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.getByRole('button', { name: /^Set 1/ })).toHaveText('Set 1: 225 × 5, RPE 8');
  await expect.poll(() => onServer(request, name)).toEqual([`${squat}: 102.0583x5@2`]);
});

test('shows last time in the set dialog and starts an open weight from it', async ({
  page,
  request,
}) => {
  const bench = unique('Bench');
  const exerciseId = await createExercise(request, bench);
  const active = (await (await request.get('/api/workouts/active')).json()) as {
    workout: { id: string } | null;
  };
  if (active.workout) await request.delete(`/api/workouts/${active.workout.id}`);
  const workoutId = randomUUID();
  const weId = randomUUID();
  const started = Date.now() - 2 * 24 * 60 * 60_000;
  await request.post('/api/workouts', {
    data: {
      id: workoutId,
      startedAt: new Date(started).toISOString(),
      timezone: 'Europe/Amsterdam',
    },
  });
  await request.post(`/api/workouts/${workoutId}/exercises`, { data: { id: weId, exerciseId } });
  await request.post(`/api/workout-exercises/${weId}/sets`, {
    data: { id: randomUUID(), weightKg: 72.5, reps: 8, rir: null },
  });
  await request.patch(`/api/workouts/${workoutId}`, {
    data: { endedAt: new Date(started + 60_000).toISOString() },
  });
  const id = await makeRoutine(request, unique('Push'), [{ exerciseId, sets: [[null, 8, null]] }]);

  await page.goto(`/routines/${id}`);
  await cells(page, bench).first().click();
  const edit = dialog(page, 'Edit set 1');
  await expect(edit.getByRole('list', { name: /^Last time/ })).toHaveText('72.5 × 8');
  await expect(edit.getByRole('textbox', { name: /^Weight/ })).toHaveValue('');
  await edit.getByRole('button', { name: 'Increase weight' }).click();
  await expect(edit.getByRole('textbox', { name: /^Weight/ })).toHaveValue('72.5');
});

test("builds a routine while the server can't be reached, and syncs it later", async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60_000);
  // One route from the start, switched below (see offline.spec.ts).
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  const bench = unique('Bench');
  const row = unique('Row');
  const name = unique('Offline');
  await createExercise(request, bench);
  // Straight to the routines: they bring the exercise list along.
  const exercises = page.waitForResponse('**/api/exercises');
  await page.goto('/routines');
  await (await exercises).finished();
  await expect(page.getByText('No routines yet')).toBeVisible();

  serverDown = true;
  await field(page, 'New routine').fill(name);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await addExercise(page, bench);
  await addExercise(page, row, `Create “${row}”`);
  await cells(page, bench).first().click();
  await dialog(page, 'Edit set 1')
    .getByRole('textbox', { name: /^Weight/ })
    .fill('50');
  await dialog(page, 'Edit set 1').getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: `Add set to ${row}` }).click();
  await repeatRow(page).click();
  await dialog(page, 'Repeat').getByText('On days of the week').click();
  await dialog(page, 'Repeat').getByText('Mon', { exact: true }).click();
  await dialog(page, 'Repeat').getByRole('button', { name: 'Save' }).click();
  await expect(repeatRow(page)).toContainText('Mon');

  expect(await listRoutines(request)).toEqual([]);

  // Meanwhile another device makes an exercise with the same name: that one is used.
  await createExercise(request, row);

  // Still there after the app was closed, with the server still away. (A new tab, and WebKit may
  // let requests through from here: see offline.spec.ts.)
  const url = page.url();
  await page.close();
  const app = await context.newPage();
  await app.goto(url);
  await expect(cells(app, bench).first()).toHaveText('Set 1: 50 × 8');
  await expect(cells(app, row)).toHaveCount(4);

  serverDown = false;
  await announceOnline(app);
  await expect
    .poll(() => onServer(request, name))
    .toEqual([`${bench}: 50x8@- 50x8@- 50x8@-`, `${row}: -x8@- -x8@- -x8@- -x8@-`]);
  await expect
    .poll(async () => (await listRoutines(request))[0]?.schedule)
    .toEqual({ kind: 'weekdays', days: [1] });
  await expect(cells(app, row)).toHaveCount(4);
  await expect(app.getByText(/waiting to sync/)).toBeHidden();
});

test('a change to a routine deleted on another device is reported, not re-created', async ({
  page,
  request,
}) => {
  const name = unique('Gone');
  const id = await makeRoutine(request, name);
  await page.goto(`/routines/${id}`);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  // A first load saves the timezone and then refreshes: not one that is answered after the deletion.
  await page.waitForLoadState('networkidle');

  await page.route('**/api/**', (route) => route.abort());
  await request.delete(`/api/routines/${id}`);
  await page.getByRole('button', { name: 'Rename routine' }).click();
  await dialog(page, 'Rename routine').getByRole('textbox', { name: 'Name' }).fill('Back again');
  await dialog(page, 'Rename routine').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Back again' })).toBeVisible();

  await page.unroute('**/api/**');
  await announceOnline(page);
  await expect(page.getByText("1 change couldn't be saved.")).toBeVisible();
  await expect(page.getByText("This routine doesn't exist.")).toBeVisible();
  expect(await listRoutines(request)).toEqual([]);
});

test('an exercise in a routine cannot be deleted', async ({ page, request }) => {
  const bench = unique('Bench');
  const exerciseId = await createExercise(request, bench);
  await makeRoutine(request, unique('Push'), [{ exerciseId, sets: [[null, 8, null]] }]);

  await page.goto('/exercises');
  await page.getByRole('button', { name: bench }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await dialog(page, `Delete ${bench}?`).getByRole('button', { name: 'Delete' }).click();

  await expect(page.getByRole('alert')).toHaveText(
    "This exercise is used in a workout or routine, so it can't be deleted.",
  );
});

test('renaming an exercise shows in its routines', async ({ page, request }) => {
  const bench = unique('Bench');
  const renamed = unique('Incline bench');
  const exerciseId = await createExercise(request, bench);
  const id = await makeRoutine(request, unique('Push'), [{ exerciseId, sets: [[null, 8, null]] }]);
  await page.goto(`/routines/${id}`);
  await expect(page.getByRole('heading', { level: 2, name: bench })).toBeVisible();

  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Exercises' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Exercises' })).toBeVisible();
  await page.getByRole('button', { name: bench }).click();
  await dialog(page, 'Edit exercise').getByRole('textbox', { name: 'Name' }).fill(renamed);
  await dialog(page, 'Edit exercise').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: renamed })).toBeVisible();
  await page.goto(`/routines/${id}`);
  await expect(page.getByRole('heading', { level: 2, name: renamed })).toBeVisible();
});

for (const theme of ['dark', 'light'] as const) {
  test(`is accessible (${theme})`, async ({ page, request }) => {
    const bench = unique('Bench');
    const exerciseId = await createExercise(request, bench);
    const otherId = await createExercise(request, unique('Dip'));
    await request.patch('/api/settings', { data: { theme } });
    await page.goto('/routines');
    await expect(page.getByText('No routines yet')).toBeVisible();
    await expectAccessible(page);
    const id = await makeRoutine(request, unique('Push'), [
      {
        exerciseId,
        sets: [
          [80, 8, 2],
          [null, 8, null],
        ],
      },
      { exerciseId: otherId, sets: [[null, 8, null]] },
    ]);
    await request.patch(`/api/routines/${id}`, {
      data: { schedule: { kind: 'weekdays', days: [1, 4] } },
    });
    await page.reload();
    await expect(page.getByRole('link', { name: /^Push/ })).toBeVisible();
    await expectAccessible(page);
    await expectTargets(page);

    await page.getByRole('link', { name: /^Push/ }).click();
    await expect(cells(page, bench)).toHaveCount(2);
    await expectAccessible(page);
    await expectTargets(page);

    await cells(page, bench).first().click();
    await expectAccessible(page);
    await expectTargets(page);
    await page.keyboard.press('Escape');

    await repeatRow(page).click();
    const repeat = dialog(page, 'Repeat');
    await expectAccessible(page);
    await expectTargets(page);
    // The seven days also work by keyboard.
    await repeat.getByRole('checkbox', { name: 'Sunday' }).focus();
    await page.keyboard.press('Space');
    await expect(repeat.getByRole('checkbox', { name: 'Sunday' })).toBeChecked();
    await repeat.getByText('Every few days').click();
    await repeat.getByLabel('Starting on').fill('');
    await repeat.getByRole('button', { name: 'Save' }).click();
    await expect(repeat.getByRole('alert')).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Rename routine' }).click();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Delete routine' }).click();
    await expectAccessible(page);
  });
}

test('fits a 320 px wide screen, also with long names and in Dutch', async ({ page, request }) => {
  const exerciseId = await createExercise(request, `${randomUUID()}${'x'.repeat(44)}`);
  const id = await makeRoutine(request, 'W'.repeat(80), [
    {
      exerciseId,
      sets: [
        [137.5, 10, 2.5],
        [null, 100, 2.5],
        [112.5, 12, null],
      ],
    },
  ]);
  await request.patch(`/api/routines/${id}`, {
    data: { schedule: { kind: 'weekdays', days: [1, 2, 3, 4, 5, 6] } },
  });
  await request.patch('/api/settings', { data: { language: 'nl' } });
  await page.setViewportSize({ width: 320, height: 640 });

  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  const spilling = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('main section button, nav a, dialog label')]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.textContent),
    );

  await page.goto('/routines');
  await expect(page.getByRole('link', { name: /^W+/ })).toBeVisible();
  expect(await overflow()).toBe(0);
  expect(await spilling()).toEqual([]);

  await page.goto(`/routines/${id}`);
  await expect(page.getByRole('button', { name: /^Set 1/ })).toBeVisible();
  expect(await overflow()).toBe(0);
  expect(await spilling()).toEqual([]);

  await page.getByRole('button', { name: /^Herhalen/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await spilling()).toEqual([]);
  await page.getByRole('dialog').getByText('Om een aantal dagen').click();
  expect(await spilling()).toEqual([]);
  const box = await page.getByRole('dialog').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(box).toBe(0);
});
