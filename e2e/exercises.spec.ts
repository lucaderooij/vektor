import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

// Projects run in parallel against one database: every test uses its own unique names.
const unique = (base: string) => `${base} ${randomUUID().slice(0, 8)}`;

async function addExercise(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'New exercise' }).fill(name);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name })).toBeVisible();
}

test('an added exercise is listed and still there after a reload', async ({ page }) => {
  const name = unique('Bench press');
  await page.goto('/exercises');

  await addExercise(page, name);
  await expect(page.getByRole('textbox', { name: 'New exercise' })).toHaveValue('');

  await page.reload();
  await expect(page.getByRole('button', { name })).toBeVisible();
});

test('a name that only differs in case is refused with a message', async ({ page }) => {
  const name = unique('Squat');
  await page.goto('/exercises');
  await addExercise(page, name);

  await page.getByRole('textbox', { name: 'New exercise' }).fill(name.toUpperCase());
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  await expect(page.getByRole('alert')).toHaveText('You already have an exercise with this name.');
});

test('an exercise can be renamed', async ({ page }) => {
  const name = unique('Deadlift');
  const renamed = `${name} (conventional)`;
  await page.goto('/exercises');
  await addExercise(page, name);

  await page.getByRole('button', { name }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit exercise' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill(renamed);
  await dialog.getByRole('button', { name: 'Save' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: renamed })).toBeVisible();
});

test('an exercise can be deleted after confirming', async ({ page }) => {
  const name = unique('Lunge');
  await page.goto('/exercises');
  await addExercise(page, name);

  await page.getByRole('button', { name }).click();
  await page
    .getByRole('dialog', { name: 'Edit exercise' })
    .getByRole('button', { name: 'Delete' })
    .click();
  const confirm = page.getByRole('dialog', { name: `Delete ${name}?` });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Delete' }).click();

  await expect(confirm).toBeHidden();
  await expect(page.getByRole('button', { name })).toHaveCount(0);
});

test('the Exercises screen with content and its dialog are accessible', async ({ page }) => {
  const name = unique('Row');
  await page.goto('/exercises');
  await addExercise(page, name);

  const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name }).click();
  await expect(page.getByRole('dialog', { name: 'Edit exercise' })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
});

test('Add with an empty field focuses the field instead of adding', async ({ page }) => {
  await page.goto('/exercises');
  await expect(page.getByRole('heading', { level: 1, name: 'Exercises' })).toBeVisible();

  await page.getByRole('button', { name: 'Add', exact: true }).click();

  await expect(page.getByRole('textbox', { name: 'New exercise' })).toBeFocused();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
