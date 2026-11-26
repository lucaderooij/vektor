import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { addEntry, daysAgo, dialog, resetBody, serverSettings } from './body.ts';
import { GUARD_MS, startFreeForm } from './start.ts';

/* When a body reminder asks (Future 11a-2). */

test.beforeEach(async ({ request }) => {
  await resetBody(request);
});

test.afterEach(async ({ request }) => {
  await resetBody(request);
});

const WEIGHT_ON = { weightReminder: { on: true, days: 7 } };
const reminder = (page: Page) => dialog(page, 'Time to weigh in');

async function openHome(page: Page) {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

async function post(request: APIRequestContext, path: string, data: object) {
  const res = await request.post(path, { data });
  expect(res.ok(), `${path}: ${res.status()}`).toBe(true);
}

/** A workout in progress, on the server, with one exercise of one set. */
async function workoutWithASet(request: APIRequestContext) {
  const workout = randomUUID();
  const exercise = randomUUID();
  const workoutExercise = randomUUID();
  await post(request, '/api/workouts', {
    id: workout,
    startedAt: new Date().toISOString(),
    timezone: 'UTC',
  });
  await post(request, '/api/exercises', { id: exercise, name: `Lift ${exercise.slice(0, 8)}` });
  await post(request, `/api/workouts/${workout}/exercises`, {
    id: workoutExercise,
    exerciseId: exercise,
  });
  await post(request, `/api/workout-exercises/${workoutExercise}/sets`, {
    id: randomUUID(),
    weightKg: 50,
    reps: 8,
    rir: 2,
  });
  return workout;
}

test('"Starting a workout" asks as a started workout opens, not on Home or on resuming', async ({
  page,
  request,
}) => {
  await request.patch('/api/settings', {
    data: { ...WEIGHT_ON, weightReminderMoment: 'workoutStart' },
  });
  await openHome(page);
  await expect(reminder(page)).toBeHidden();

  await startFreeForm(page);
  await expect(reminder(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(reminder(page)).toBeHidden();

  await openHome(page);
  await expect(reminder(page)).toBeHidden();
  await page.getByRole('button', { name: 'Resume workout' }).click();
  await expect(page).toHaveURL(/\/workout$/);
  await page.waitForLoadState('networkidle');
  await expect(reminder(page)).toBeHidden();
});

test('"Finishing a workout" asks on Home after Finish, not after Discard', async ({
  page,
  request,
}) => {
  await request.patch('/api/settings', {
    data: { ...WEIGHT_ON, weightReminderMoment: 'workoutEnd' },
  });
  const finished = await workoutWithASet(request);
  await page.goto('/workout');
  await page.waitForLoadState('networkidle');
  await expect(reminder(page)).toBeHidden();
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(reminder(page)).toBeVisible();
  await page.waitForTimeout(GUARD_MS);
  await reminder(page).getByRole('button', { name: 'Skip' }).click();
  await expect
    .poll(async () => (await serverSettings(request)).weightReminderSkippedOn)
    .toBe(daysAgo(0));
  // The finished workout isn't left for other tests.
  await expect
    .poll(async () => (await request.delete(`/api/workouts/${finished}`)).ok())
    .toBe(true);

  await request.patch('/api/settings', { data: { weightReminderSkippedOn: null } });
  await workoutWithASet(request);
  await page.goto('/workout');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Discard workout' }).click();
  await dialog(page, 'Discard this workout?').getByRole('button', { name: 'Discard' }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await page.waitForLoadState('networkidle');
  await expect(reminder(page)).toBeHidden();
});

test('"Opening the app" does not ask as a workout starts', async ({ page, request }) => {
  await request.patch('/api/settings', { data: WEIGHT_ON });
  await openHome(page);
  await expect(reminder(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await startFreeForm(page);
  await page.waitForLoadState('networkidle');
  await expect(reminder(page)).toBeHidden();
});

test('"In the morning" asks on an opening before 12:00 only', async ({ page, request }) => {
  await request.patch('/api/settings', {
    data: { ...WEIGHT_ON, weightReminderMoment: 'morning' },
  });
  const at = (hour: number) => {
    const time = new Date();
    time.setHours(hour, 0, 0, 0);
    return time;
  };
  await page.clock.setFixedTime(at(15));
  await openHome(page);
  await expect(reminder(page)).toBeHidden();

  await page.clock.setFixedTime(at(9));
  await openHome(page);
  await expect(reminder(page)).toBeVisible();
});

test('weekly asks on its weekday, even within the interval', async ({ page, request }) => {
  const today = new Date().getDay() || 7;
  await request.patch('/api/settings', {
    data: { ...WEIGHT_ON, weightReminderWeekday: today },
  });
  await addEntry(request, { kind: 'weight', measuredOn: daysAgo(1), value: 81 });
  await openHome(page);
  await expect(reminder(page)).toBeVisible();
  await reminder(page).getByRole('button', { name: 'Skip' }).click();
  await expect(reminder(page)).toBeHidden();
  await openHome(page);
  await expect(reminder(page)).toBeHidden();
});
