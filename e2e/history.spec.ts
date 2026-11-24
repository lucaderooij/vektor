import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { GUARD_MS, startFreeForm } from './start.ts';

test.beforeEach(async ({ request }) => {
  const { workout } = (await (await request.get('/api/workouts/active')).json()) as {
    workout: { id: string } | null;
  };
  if (workout) await request.delete(`/api/workouts/${workout.id}`);
});

/** A completed workout made through the API: one exercise with two sets. */
async function completedWorkout(request: APIRequestContext, exerciseName: string) {
  const exerciseId = randomUUID();
  const workoutId = randomUUID();
  const weId = randomUUID();
  // Recent, so it is on the first history page however many workouts other tests left.
  const startedAt = new Date(Date.now() - 60_000).toISOString();
  expect(
    (await request.post('/api/exercises', { data: { id: exerciseId, name: exerciseName } })).ok(),
  ).toBe(true);
  await request.post('/api/workouts', {
    data: { id: workoutId, startedAt, timezone: 'Europe/Amsterdam' },
  });
  await request.post(`/api/workouts/${workoutId}/exercises`, { data: { id: weId, exerciseId } });
  for (const reps of [8, 6]) {
    await request.post(`/api/workout-exercises/${weId}/sets`, {
      data: { id: randomUUID(), weightKg: 70, reps, rir: 2 },
    });
  }
  const finished = await request.patch(`/api/workouts/${workoutId}`, {
    data: { endedAt: new Date().toISOString() },
  });
  expect(finished.ok()).toBe(true);
  return workoutId;
}

test('a completed workout is listed and can be edited and deleted', async ({ page, request }) => {
  const name = `Squat ${randomUUID().slice(0, 8)}`;
  const workoutId = await completedWorkout(request, name);

  await page.goto('/history');
  const row = page.locator(`a[href="/workouts/${workoutId}"]`);
  await expect(row).toBeVisible();
  await expect(row).toContainText('1 exercise · 2 sets');

  // Still listed after a reload.
  await page.reload();
  await row.click();
  await expect(page).toHaveURL(new RegExp(`/workouts/${workoutId}$`));
  await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();

  const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);

  // Edit set 2.
  await page.getByRole('button', { name: /^Set 2[^0-9]/ }).click();
  const edit = page.getByRole('dialog', { name: 'Edit set 2' });
  await edit.getByRole('button', { name: 'Increase reps' }).click();
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: /^Set 2.*70 × 7/ })).toBeVisible();

  // Delete set 1.
  await page.getByRole('button', { name: /^Set 1[^0-9]/ }).click();
  await page
    .getByRole('dialog', { name: 'Edit set 1' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByRole('button', { name: /^Set 2[^0-9]/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Set 1.*70 × 7/ })).toBeVisible();

  // Delete the workout.
  await page.getByRole('button', { name: 'Delete workout' }).click();
  await page
    .getByRole('dialog', { name: 'Delete this workout?' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.locator(`a[href="/workouts/${workoutId}"]`)).toHaveCount(0);
});

test('a finished workout shows up on Home and in History right away', async ({ page, request }) => {
  const name = `Row ${randomUUID().slice(0, 8)}`;
  await request.post('/api/exercises', { data: { id: randomUUID(), name } });

  await page.goto('/');
  await startFreeForm(page);
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  await picker.getByRole('textbox', { name: 'Search or create' }).fill(name);
  await picker.getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: 'Log set 1' }).click();
  await expect(page.getByRole('button', { name: /^Set 1[^0-9]/ })).toBeVisible();
  await page.getByRole('button', { name: 'Finish workout' }).click();

  await expect(page).toHaveURL(/:\d+\/$/);
  const row = page.getByRole('link', { name: /1 exercise · 1 set/ }).first();
  await expect(row).toBeVisible();
  const href = (await row.getAttribute('href')) ?? '';
  await page.waitForTimeout(GUARD_MS);
  await page.getByRole('link', { name: 'All history' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await expect(page.locator(`a[href="${href}"]`)).toContainText('1 exercise · 1 set');
});

test('an unknown workout id shows a not-found message', async ({ page }) => {
  await page.goto(`/workouts/${randomUUID()}`);

  await expect(page.getByText("This workout doesn't exist.")).toBeVisible();
});
