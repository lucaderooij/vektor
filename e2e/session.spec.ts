import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { announceOnline } from './online.ts';
import { GUARD_MS, startFreeForm } from './start.ts';
import { settled } from './settled.ts';

// Future 4: last time, reordering, and adding to a finished workout.

const unique = (base: string) => `${base} ${randomUUID().slice(0, 8)}`;
const DEFAULTS = { weightUnit: 'kg', effortUnit: 'rir', theme: 'dark', language: 'en' };
const DAY = 24 * 60;
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.beforeEach(async ({ request }) => {
  const res = await request.get('/api/workouts/active');
  const { workout } = (await res.json()) as { workout: { id: string } | null };
  if (workout) await request.delete(`/api/workouts/${workout.id}`);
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

type SetRow = [weightKg: number, reps: number, rir: number | null];

/** A workout through the API; finished 50 seconds after it started, unless `open`. */
async function makeWorkout(
  request: APIRequestContext,
  minutesAgo: number,
  content: { exerciseId: string; sets: SetRow[] }[],
  open = false,
) {
  const id = randomUUID();
  const started = Date.now() - minutesAgo * 60_000 - 60_000;
  const start = await request.post('/api/workouts', {
    data: { id, startedAt: new Date(started).toISOString(), timezone: 'Europe/Amsterdam' },
  });
  expect(start.ok()).toBe(true);
  for (const { exerciseId, sets } of content) {
    const weId = randomUUID();
    await request.post(`/api/workouts/${id}/exercises`, { data: { id: weId, exerciseId } });
    for (const [weightKg, reps, rir] of sets) {
      await request.post(`/api/workout-exercises/${weId}/sets`, {
        data: { id: randomUUID(), weightKg, reps, rir },
      });
    }
  }
  if (!open) {
    const end = await request.patch(`/api/workouts/${id}`, {
      data: { endedAt: new Date(started + 50_000).toISOString() },
    });
    expect(end.ok()).toBe(true);
  }
  return id;
}

/** The server's copy of a workout as "name: 80x8 80x7" per exercise, in order. */
async function onServer(request: APIRequestContext, id: string) {
  const res = await request.get(`/api/workouts/${id}`);
  const detail = (await res.json()) as {
    exercises: { name: string; sets: { weightKg: number; reps: number }[] }[];
  };
  return detail.exercises.map((e) =>
    [e.name, ...e.sets.map((s) => `${String(s.weightKg)}x${String(s.reps)}`)].join(' '),
  );
}

const weight = (page: Page) => page.getByRole('textbox', { name: /^Weight/ });
const reps = (page: Page) => page.getByRole('textbox', { name: 'Reps', exact: true });

async function pickExercise(page: Page, name: string) {
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  await picker.getByRole('textbox', { name: 'Search or create' }).fill(name);
  await picker.getByRole('button', { name, exact: true }).click();
  await expect(picker).toBeHidden();
}

async function expectAccessible(page: Page) {
  await settled(page);
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

test('the open exercise shows last time and starts from it', async ({ page, request }) => {
  const bench = unique('Bench press');
  const row = unique('Row');
  const exerciseId = await createExercise(request, bench);
  await createExercise(request, row);
  await makeWorkout(request, 9 * DAY, [{ exerciseId, sets: [[70, 5, 1]] }]);
  await makeWorkout(request, 2 * DAY, [
    {
      exerciseId,
      sets: [
        [80, 8, 2],
        [82.5, 6, null],
      ],
    },
  ]);

  await page.goto('/');
  await startFreeForm(page);
  await pickExercise(page, bench);

  const lastTime = page.getByRole('list', { name: /^Last time/ });
  await expect(lastTime.getByRole('listitem')).toHaveText(['80 × 8 RIR 2', '82.5 × 6']);
  await expect(weight(page)).toHaveValue('80');
  await expect(reps(page)).toHaveValue('8');
  await expect(page.getByRole('textbox', { name: 'RIR (reps in reserve)' })).toHaveValue('2');
  await expectAccessible(page);

  // The second set copies the first one of today, not last time's second.
  await page.getByRole('button', { name: 'Increase weight' }).click();
  await page.getByRole('button', { name: 'Log set 1' }).click();
  await expect(page.getByRole('button', { name: /^Set 1.*82.5 × 8.*RIR 2/ })).toBeVisible();
  await expect(weight(page)).toHaveValue('82.5');
  await expect(reps(page)).toHaveValue('8');

  // An exercise done for the first time says nothing and starts empty-handed.
  await pickExercise(page, row);
  await expect(page.getByRole('heading', { level: 2, name: row })).toBeVisible();
  await expect(lastTime).toHaveCount(0);
  await expect(weight(page)).toHaveValue('0');
  await expect(reps(page)).toHaveValue('8');
});

test('last time follows the units, the effort unit, the language and the theme', async ({
  page,
  request,
}) => {
  const exerciseId = await createExercise(request, unique('Squat'));
  // 220.46 lb (100 kg) and a weight entered as exactly 45 lb.
  await makeWorkout(request, 2 * DAY, [
    {
      exerciseId,
      sets: [
        [20.4117, 8, 2],
        [100, 5, 0.5],
      ],
    },
  ]);
  await makeWorkout(request, 0, [{ exerciseId, sets: [] }], true);
  await request.patch('/api/settings', {
    data: { weightUnit: 'lb', effortUnit: 'rpe', language: 'nl', theme: 'light' },
  });

  await page.goto('/workout');

  const lastTime = page.getByRole('list', { name: /^Vorige keer/ });
  await expect(lastTime.getByRole('listitem')).toHaveText(['45 × 8 RPE 8', '220.46 × 5 RPE 9.5']);
  await expect(page.getByRole('textbox', { name: /^Gewicht/ })).toHaveValue('45');
  await expectAccessible(page);
});

test('a value already touched is kept when last time arrives late', async ({ page, request }) => {
  const exerciseId = await createExercise(request, unique('Deadlift'));
  await makeWorkout(request, 2 * DAY, [{ exerciseId, sets: [[140, 5, 1]] }]);
  await makeWorkout(request, 0, [{ exerciseId, sets: [] }], true);
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/workouts/last-times', async (route) => {
    await held;
    await route.continue();
  });

  await page.goto('/workout');
  await page.getByRole('button', { name: 'Increase reps' }).click();
  await expect(reps(page)).toHaveValue('9');
  release();

  await expect(page.getByRole('list', { name: /^Last time/ })).toBeVisible();
  await expect(reps(page)).toHaveValue('9');
  await expect(weight(page)).toHaveValue('0');
});

test("a workout finished while the server can't be reached is the next one's last time", async ({
  page,
  context,
  request,
}) => {
  const press = unique('Overhead press');
  const exerciseId = await createExercise(request, press);
  await makeWorkout(request, 2 * DAY, [{ exerciseId, sets: [[40, 8, null]] }]);
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  // The start page loads the exercises and last times before the connection goes.
  const lastTimesLoaded = page.waitForResponse('**/api/workouts/last-times');
  await page.goto('/exercises');
  await expect(page.getByRole('button', { name: press })).toBeVisible();
  await page.getByRole('link', { name: 'Home' }).first().click();
  await lastTimesLoaded;
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeEnabled();
  serverDown = true;

  await startFreeForm(page);
  await pickExercise(page, press);
  await expect(page.getByRole('list', { name: /^Last time/ })).toHaveText('40 × 8');
  await page.getByRole('button', { name: 'Increase weight' }).click();
  await page.getByRole('button', { name: 'Log set 1' }).click();
  await expect(page.getByRole('button', { name: /^Set 1.*42.5 × 8/ })).toBeVisible();
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page).toHaveURL(/:\d+\/$/);

  await page.waitForTimeout(GUARD_MS);
  await startFreeForm(page);
  await pickExercise(page, press);
  await expect(page.getByRole('list', { name: /^Last time/ })).toHaveText('42.5 × 8');
  await expect(weight(page)).toHaveValue('42.5');

  // Both workouts reach the server. (It also leaves nothing unsynced that could still arrive
  // during the next test.)
  serverDown = false;
  await announceOnline(page);
  await expect
    .poll(async () => {
      // In this order: last times first, so the workout in progress after it can only be the second.
      const { lastTimes } = (await (await request.get('/api/workouts/last-times')).json()) as {
        lastTimes: { exerciseId: string; sets: { weightKg: number }[] }[];
      };
      const { workout } = (await (await request.get('/api/workouts/active')).json()) as {
        workout: { exercises: { name: string }[] } | null;
      };
      return {
        // Finished: the first workout. (While it is in progress it looks like the second.)
        lastTime: lastTimes
          .find((l) => l.exerciseId === exerciseId)
          ?.sets.map((set) => set.weightKg),
        inProgress: workout?.exercises.map((e) => e.name),
      };
    })
    .toEqual({ lastTime: [42.5], inProgress: [press] });
});

test('reorders the exercises of the workout in progress', async ({ page, context, request }) => {
  const names = [unique('Alpha'), unique('Bravo'), unique('Charlie')];
  const [alpha = '', bravo = '', charlie = ''] = names;
  const content = [];
  for (const name of names) {
    content.push({ exerciseId: await createExercise(request, name), sets: [] });
  }
  const id = await makeWorkout(request, 0, content, true);
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );

  await page.goto('/workout');
  // Charlie, the last one, is open.
  await expect(page.getByRole('heading', { level: 2, name: charlie })).toBeVisible();
  const reorder = page.getByRole('button', { name: 'Reorder exercises' });
  await reorder.click();
  const dialog = page.getByRole('dialog', { name: 'Reorder exercises' });
  const rows = dialog.getByRole('listitem');
  await expect(rows).toContainText(names);
  await expectAccessible(page);

  // By keyboard: focus stays on the exercise being moved, also at the top.
  const up = dialog.getByRole('button', { name: `Move ${charlie} up` });
  await up.focus();
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('status')).toHaveText(`${charlie}: 2 of 3`);
  await expect(up).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(rows).toContainText([charlie, alpha, bravo]);
  await expect(up).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(rows).toContainText([charlie, alpha, bravo]);
  // Moving down moves the row itself, which drops focus unless it is given back.
  const down = dialog.getByRole('button', { name: `Move ${charlie} down` });
  await down.focus();
  await page.keyboard.press('Enter');
  await expect(down).toBeFocused();
  await up.click();
  await expect(rows).toContainText([charlie, alpha, bravo]);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(reorder).toBeFocused();

  // Charlie stays open, and the server has the order.
  await expect(page.getByRole('heading', { level: 2, name: charlie })).toBeVisible();
  await expect.poll(() => onServer(request, id)).toEqual([charlie, alpha, bravo]);

  // Cancel changes nothing.
  await reorder.click();
  await dialog.getByRole('button', { name: `Move ${bravo} up` }).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(reorder).toBeFocused();

  // Also without the server: it shows at once and syncs later.
  serverDown = true;
  await reorder.click();
  await dialog.getByRole('button', { name: `Move ${bravo} up` }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await reorder.click();
  await expect(rows).toContainText([charlie, bravo, alpha]);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(await onServer(request, id)).toEqual([charlie, alpha, bravo]);
  serverDown = false;
  await announceOnline(page);
  await expect.poll(() => onServer(request, id)).toEqual([charlie, bravo, alpha]);
});

test('a workout with one exercise offers no reordering', async ({ page, request }) => {
  const exerciseId = await createExercise(request, unique('Curl'));
  await makeWorkout(request, 0, [{ exerciseId, sets: [] }], true);

  await page.goto('/workout');

  await expect(page.getByRole('button', { name: 'Add exercise' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reorder exercises' })).toHaveCount(0);
});

test('adds an exercise and sets to a finished workout, and reorders it', async ({
  page,
  request,
}) => {
  const squat = unique('Squat');
  const forgotten = unique('Leg curl');
  const squatId = await createExercise(request, squat);
  const forgottenId = await createExercise(request, forgotten);
  await makeWorkout(request, 5 * DAY, [{ exerciseId: forgottenId, sets: [[35, 12, 1]] }]);
  // Minutes, not days, ago: the history's first page also holds other tests' workouts.
  const id = await makeWorkout(request, 2, [{ exerciseId: squatId, sets: [[100, 5, 2]] }]);
  // Newer than the workout being edited: never its "last time".
  await makeWorkout(request, 0, [{ exerciseId: squatId, sets: [[120, 1, 0]] }]);

  await page.goto(`/workouts/${id}`);
  await pickExercise(page, forgotten);

  // Its first set is asked for at once, starting from last time.
  const first = page.getByRole('dialog', { name: 'Add set 1' });
  await expect(first).toContainText(forgotten);
  await expect(weight(page)).toHaveValue('35');
  await expect(reps(page)).toHaveValue('12');
  await expectAccessible(page);
  await first.getByRole('button', { name: 'Increase weight' }).click();
  await first.getByRole('button', { name: 'Add set' }).click();
  await expect(first).toBeHidden();
  await expect(page.getByRole('button', { name: /^Set 1.*37.5 × 12.*RIR 1/ })).toBeVisible();

  // The next one copies it; focus returns to the cell that opened the dialog.
  const addToForgotten = page.getByRole('button', { name: `Add set to ${forgotten}` });
  await addToForgotten.click();
  const second = page.getByRole('dialog', { name: 'Add set 2' });
  await expect(weight(page)).toHaveValue('37.5');
  await second.getByRole('button', { name: 'Decrease reps' }).click();
  await second.getByRole('button', { name: 'Add set' }).click();
  await expect(second).toBeHidden();
  await expect(addToForgotten).toBeFocused();

  // Cancelling adds nothing.
  await page.getByRole('button', { name: `Add set to ${squat}` }).click();
  await expect(weight(page)).toHaveValue('100');
  await page
    .getByRole('dialog', { name: 'Add set 2' })
    .getByRole('button', { name: 'Cancel' })
    .click();

  await page.getByRole('button', { name: 'Reorder exercises' }).click();
  const reorder = page.getByRole('dialog', { name: 'Reorder exercises' });
  await reorder.getByRole('button', { name: `Move ${forgotten} up` }).click();
  await reorder.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([forgotten, squat]);
  await expectAccessible(page);

  await expect
    .poll(() => onServer(request, id))
    .toEqual([`${forgotten} 37.5x12 37.5x11`, `${squat} 100x5`]);

  // The history row counts them.
  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.locator(`a[href="/workouts/${id}"]`)).toContainText('2 exercises · 3 sets');
});

test('an exercise added to an old workout never starts from a newer one', async ({
  page,
  request,
}) => {
  const name = unique('Dip');
  const other = unique('Plank');
  const exerciseId = await createExercise(request, name);
  const otherId = await createExercise(request, other);
  const old = await makeWorkout(request, 3 * DAY, [{ exerciseId: otherId, sets: [[0, 60, null]] }]);
  await makeWorkout(request, 1, [{ exerciseId, sets: [[20, 6, 1]] }]);

  await page.goto(`/workouts/${old}`);
  await pickExercise(page, name);

  await expect(page.getByRole('dialog', { name: 'Add set 1' })).toBeVisible();
  await expect(weight(page)).toHaveValue('0');
  await expect(reps(page)).toHaveValue('8');
});

test('the exercise picker opens with an empty search again', async ({ page, request }) => {
  const name = unique('Lunge');
  await createExercise(request, name);
  await makeWorkout(request, 0, [], true);

  await page.goto('/workout');
  await pickExercise(page, name);
  await page.getByRole('button', { name: 'Add exercise' }).click();

  await expect(page.getByRole('textbox', { name: 'Search or create' })).toHaveValue('');
});

test('focus returns to the set after editing it', async ({ page, request }) => {
  const exerciseId = await createExercise(request, unique('Hip thrust'));
  await makeWorkout(request, 0, [{ exerciseId, sets: [[60, 10, null]] }], true);

  await page.goto('/workout');
  const set = page.getByRole('button', { name: /^Set 1[^0-9]/ });
  await set.click();
  await page
    .getByRole('dialog', { name: 'Edit set 1' })
    .getByRole('button', { name: 'Cancel' })
    .click();

  await expect(set).toBeFocused();
});

test('a closing dialog returns focus at once, so it never takes it from a field', async ({
  page,
  request,
}) => {
  const name = unique('Face pull');
  await createExercise(request, name);
  await makeWorkout(request, 0, [], true);

  await page.goto('/workout');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  await picker.getByRole('textbox', { name: 'Search or create' }).fill(name);
  // The moment the dialog is gone, start typing a weight.
  const keptFocus = page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const observer = new MutationObserver(() => {
          if (document.querySelector('dialog')) return;
          observer.disconnect();
          const field = document.querySelector<HTMLInputElement>('input[aria-label^="Weight"]');
          field?.focus();
          setTimeout(() => {
            resolve(field !== null && document.activeElement === field);
          }, 300);
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }),
  );
  await picker.getByRole('button', { name, exact: true }).click();

  expect(await keptFocus).toBe(true);
});

test('a wide set stays inside its cell', async ({ page, request }) => {
  const exerciseId = await createExercise(request, unique('Leg press'));
  const wide: SetRow = [102.75, 12, 0.5];
  await makeWorkout(request, 2 * DAY, [{ exerciseId, sets: [wide] }]);
  await makeWorkout(request, 0, [{ exerciseId, sets: [wide, wide] }], true);

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/workout');

  const set = page.getByRole('button', { name: /^Set 1[^0-9]/ });
  await expect(set).toBeVisible();
  // Every line of every cell in the grid, the Now cell included.
  const spills = await set.evaluate((cell) =>
    [...(cell.parentElement?.children ?? [])].some((c) =>
      [...c.querySelectorAll(':scope > span:not(.sr-only)')].some(
        (line) =>
          line.getBoundingClientRect().bottom > c.getBoundingClientRect().bottom - 4 ||
          line.scrollWidth > c.clientWidth,
      ),
    ),
  );
  expect(spills).toBe(false);
});
