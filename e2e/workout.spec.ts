import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { startFreeForm } from './start.ts';
import { settled } from './settled.ts';

const unique = (base: string) => `${base} ${randomUUID().slice(0, 8)}`;

// One workout can be in progress; start every test from a clean slate.
test.beforeEach(async ({ request }) => {
  await discardActiveWorkout(request);
});

async function discardActiveWorkout(request: APIRequestContext) {
  const res = await request.get('/api/workouts/active');
  const { workout } = (await res.json()) as { workout: { id: string } | null };
  if (workout) await request.delete(`/api/workouts/${workout.id}`);
}

async function createExercise(request: APIRequestContext, name: string) {
  const res = await request.post('/api/exercises', { data: { id: randomUUID(), name } });
  expect(res.ok()).toBe(true);
}

async function startWorkout(page: Page) {
  await page.goto('/');
  await startFreeForm(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Workout' })).toBeVisible();
}

async function addExistingExercise(page: Page, name: string) {
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  await picker.getByRole('textbox', { name: 'Search or create' }).fill(name);
  await picker.getByRole('button', { name, exact: true }).click();
  await expect(picker).toBeHidden();
}

test('logs a full workout and keeps it across a reload', async ({ page, request }) => {
  const bench = unique('Bench press');
  const created = unique('Pull-up');
  await createExercise(request, bench);

  await startWorkout(page);
  await addExistingExercise(page, bench);

  // First set: type the weight, step the reps and RIR.
  await page.getByRole('textbox', { name: 'Weight (kg)' }).fill('80');
  await page.getByRole('textbox', { name: 'Weight (kg)' }).blur();
  await page.getByRole('textbox', { name: 'Reps', exact: true }).fill('8');
  await page.getByRole('textbox', { name: 'Reps', exact: true }).blur();
  await page.getByRole('button', { name: 'Increase RIR' }).click();
  await page.getByRole('button', { name: 'Log set 1' }).click();
  await expect(page.getByRole('button', { name: /^Set 1.*80 × 8.*RIR 2/ })).toBeVisible();

  // The next set is pre-filled from the previous one.
  await expect(page.getByRole('textbox', { name: 'Weight (kg)' })).toHaveValue('80');
  await page.getByRole('button', { name: 'Increase weight' }).click();
  await page.getByRole('button', { name: 'Log set 2' }).click();
  await expect(page.getByRole('button', { name: /^Set 2.*82.5 × 8.*RIR 2/ })).toBeVisible();

  // Edit set 1.
  await page.getByRole('button', { name: /^Set 1[^0-9]/ }).click();
  const editSet = page.getByRole('dialog', { name: 'Edit set 1' });
  await editSet.getByRole('button', { name: 'Increase reps' }).click();
  await editSet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: /^Set 1.*80 × 9/ })).toBeVisible();

  // Create an exercise inline and log a bodyweight set without RIR.
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  await picker.getByRole('textbox', { name: 'Search or create' }).fill(created);
  await picker.getByRole('button', { name: `Create “${created}”` }).click();
  await expect(picker).toBeHidden();
  await page.getByRole('button', { name: 'Log set 1' }).click();
  await expect(page.getByRole('button', { name: /^Set 1.*0 × 8.*no RIR/ })).toBeVisible();

  const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  await settled(page);
  expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);

  // Reloading resumes the same workout.
  await page.reload();
  await expect(page.getByRole('button', { name: bench })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Set 1.*0 × 8/ })).toBeVisible();

  // Open the first exercise again: only one exercise is expanded at a time.
  await page.getByRole('button', { name: bench }).click();
  await expect(page.getByRole('button', { name: /^Set 2.*82.5 × 8/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Set 1.*0 × 8/ })).toHaveCount(0);

  // Delete set 2.
  await page.getByRole('button', { name: /^Set 2[^0-9]/ }).click();
  await page
    .getByRole('dialog', { name: 'Edit set 2' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByRole('button', { name: /^Set 2[^0-9]/ })).toHaveCount(0);

  // Remove the second exercise.
  await page.getByRole('button', { name: created }).click();
  await page.getByRole('button', { name: `Remove ${created}` }).click();
  await page
    .getByRole('dialog', { name: `Remove ${created}?` })
    .getByRole('button', { name: 'Remove' })
    .click();
  await expect(page.getByRole('button', { name: created })).toHaveCount(0);

  // Finish.
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible();
});

test('Home offers to resume a workout in progress', async ({ page, request }) => {
  await startWorkout(page);

  await page.goto('/');
  await page.getByRole('button', { name: 'Resume workout' }).click();

  await expect(page).toHaveURL(/\/workout$/);
  await page.getByRole('button', { name: 'Discard workout' }).click();
  await page
    .getByRole('dialog', { name: 'Discard this workout?' })
    .getByRole('button', { name: 'Discard' })
    .click();
  await expect(page).toHaveURL(/:\d+\/$/);
  // On the server too, before the next test: closing the page could leave it in progress there.
  await expect
    .poll(async () => (await (await request.get('/api/workouts/active')).json()) as unknown)
    .toEqual({ workout: null });
});

test('finishing a workout without sets offers to discard it', async ({ page }) => {
  await startWorkout(page);

  await page.getByRole('button', { name: 'Finish workout' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nothing logged yet' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Discard' }).click();

  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible();
});
