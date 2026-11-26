import { expect, test, type Page } from '@playwright/test';
import {
  addEntry,
  daysAgo,
  dialog,
  entries,
  expectAccessible,
  resetBody,
  serverSettings,
} from './body.ts';

test.beforeEach(async ({ request }) => {
  await resetBody(request);
});

test.afterEach(async ({ request }) => {
  await resetBody(request);
});

const WEIGHT_ON = { weightReminder: { on: true, days: 7 } };
const reminder = (page: Page) => dialog(page, 'Time to weigh in');

/** Opens Home and waits until everything has loaded, so a pop-up that is due has shown. */
async function openHome(page: Page) {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('with no weigh-in yet it asks for one, in the middle, and adds it for today', async ({
  page,
  request,
}) => {
  await request.patch('/api/settings', { data: WEIGHT_ON });
  await openHome(page);
  await expect(reminder(page)).toBeVisible();
  const field = reminder(page).getByRole('textbox', { name: 'Weight (kg)' });
  await expect(field).toHaveValue('75');
  await expect(reminder(page).getByRole('textbox', { name: 'Body fat (%)' })).toHaveCount(0);

  const box = await reminder(page).boundingBox();
  const viewport = page.viewportSize();
  if (!box || !viewport) throw new Error('No pop-up.');
  expect(Math.abs(box.y + box.height / 2 - viewport.height / 2)).toBeLessThan(viewport.height / 8);

  await field.fill('80.4');
  await reminder(page).getByRole('button', { name: 'Add entry' }).click();
  await expect(reminder(page)).toBeHidden();
  await expect
    .poll(async () => (await entries(request)).map((e) => [e.measuredOn, e.value]))
    .toEqual([[daysAgo(0), 80.4]]);
  await openHome(page);
  await expect(reminder(page)).toBeHidden();
});

test('is due the interval after the newest weigh-in, not a day before', async ({
  page,
  request,
}) => {
  await request.patch('/api/settings', { data: WEIGHT_ON });
  await addEntry(request, { kind: 'weight', measuredOn: daysAgo(6), value: 81 });
  await openHome(page);
  await expect(reminder(page)).toBeHidden();

  await addEntry(request, { kind: 'weight', measuredOn: daysAgo(13), value: 82 });
  const [recent] = (await entries(request)).filter((e) => e.measuredOn === daysAgo(6));
  await request.patch(`/api/body-entries/${recent?.id ?? ''}`, {
    data: { measuredOn: daysAgo(7) },
  });
  await openHome(page);
  await expect(reminder(page)).toBeVisible();
  // It starts at the latest weigh-in.
  await expect(reminder(page).getByRole('textbox', { name: 'Weight (kg)' })).toHaveValue('81');
});

test('Skip waits until the next interval, on every device', async ({ page, request }) => {
  await request.patch('/api/settings', { data: WEIGHT_ON });
  await openHome(page);
  await reminder(page).getByRole('button', { name: 'Skip' }).click();
  await expect(reminder(page)).toBeHidden();
  await expect
    .poll(async () => (await serverSettings(request)).weightReminderSkippedOn)
    .toBe(daysAgo(0));
  expect(await entries(request)).toEqual([]);
  await openHome(page);
  await expect(reminder(page)).toBeHidden();
});

test('closed otherwise, it comes back the next time the app is opened', async ({
  page,
  request,
}) => {
  await request.patch('/api/settings', { data: WEIGHT_ON });
  await openHome(page);
  await expect(reminder(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(reminder(page)).toBeHidden();
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Progress' })
    .click();
  await expect(reminder(page)).toBeHidden();
  await openHome(page);
  await expect(reminder(page)).toBeVisible();
});

test('a reminder turned on while the app is open asks the next time it is opened', async ({
  page,
  request,
}) => {
  await page.goto('/settings/weight');
  await page.waitForLoadState('networkidle');
  await page.getByRole('group', { name: 'Reminder' }).getByText('On', { exact: true }).click();
  await expect.poll(async () => (await serverSettings(request)).weightReminder.on).toBe(true);
  await page.getByRole('button', { name: 'Add weigh-in' }).click();
  await expect(dialog(page, 'Add weigh-in')).toBeVisible();
  await expect(reminder(page)).toBeHidden();
  await dialog(page, 'Add weigh-in').getByRole('button', { name: 'Cancel' }).click();
  await expect(reminder(page)).toBeHidden();

  await openHome(page);
  await expect(reminder(page)).toBeVisible();
});

test('both due: one pop-up with both, adding an entry of each', async ({ page, request }) => {
  await request.patch('/api/settings', {
    data: { ...WEIGHT_ON, bodyFatReminder: { on: true, days: 30 } },
  });
  await addEntry(request, { kind: 'bodyFat', measuredOn: daysAgo(30), value: 18 });
  await openHome(page);
  await expect(reminder(page)).toBeVisible();
  await expect(reminder(page).getByRole('textbox', { name: 'Body fat (%)' })).toHaveValue('18');
  await reminder(page).getByRole('button', { name: 'Add entry' }).click();
  await expect(reminder(page)).toBeHidden();
  await expect
    .poll(async () =>
      (await entries(request))
        .filter((e) => e.measuredOn === daysAgo(0))
        .map((e) => [e.kind, e.value])
        .sort(),
    )
    .toEqual([
      ['bodyFat', 18],
      ['weight', 75],
    ]);
});

test('never shows while a workout is in progress', async ({ page, request }) => {
  await request.patch('/api/settings', { data: WEIGHT_ON });
  const res = await request.post('/api/workouts', {
    data: {
      id: crypto.randomUUID(),
      startedAt: new Date().toISOString(),
      timezone: 'Europe/Amsterdam',
    },
  });
  expect(res.ok()).toBe(true);
  await openHome(page);
  await expect(page.getByRole('button', { name: /Resume/ }).first()).toBeVisible();
  await expect(reminder(page)).toBeHidden();
  await page.goto('/workout');
  await page.waitForLoadState('networkidle');
  await expect(reminder(page)).toBeHidden();
});

for (const theme of ['dark', 'light'] as const) {
  test(`is accessible in the ${theme} theme, and fits 320 px in Dutch`, async ({
    page,
    request,
  }) => {
    await request.patch('/api/settings', {
      data: {
        ...WEIGHT_ON,
        bodyFatReminder: { on: true, days: 30 },
        theme,
        language: 'nl',
      },
    });
    await page.setViewportSize({ width: 320, height: 700 });
    await openHome(page);
    await expect(dialog(page, 'Tijd om te wegen')).toBeVisible();
    await expectAccessible(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  });
}
