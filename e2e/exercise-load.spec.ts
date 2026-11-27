import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { addEntry, daysAgo, dialog, expectAccessible, resetBody } from './body.ts';
import { announceOnline } from './online.ts';

// Future 11b-1: an exercise's load, Weights or Bodyweight with the user's share, set in the body
// profile and in the exercise itself, the same value; the records' 1RM counts it.

interface Exercise {
  id: string;
  name: string;
  load?: { kind: string; sharePct?: number; origin?: string; studyRow?: string | null };
}

async function exercisesOf(request: APIRequestContext): Promise<Exercise[]> {
  return ((await (await request.get('/api/exercises')).json()) as { exercises: Exercise[] })
    .exercises;
}

/** Every exercise back to Weights: the e2e database is shared by the tests. */
async function resetLoads(request: APIRequestContext) {
  for (const e of await exercisesOf(request)) {
    if (e.load?.kind === 'bodyweight') {
      await request.put(`/api/exercises/${e.id}/load`, { data: { kind: 'weights' } });
    }
  }
}

async function createExercise(request: APIRequestContext, name: string) {
  const exercise = { id: randomUUID(), name: `${name} ${randomUUID().slice(0, 8)}` };
  expect((await request.post('/api/exercises', { data: exercise })).ok()).toBe(true);
  return exercise;
}

const loadOf = async (request: APIRequestContext, id: string) =>
  (await exercisesOf(request)).find((e) => e.id === id)?.load;

async function setLoad(request: APIRequestContext, id: string, load: Exercise['load']) {
  expect((await request.put(`/api/exercises/${id}/load`, { data: load })).status()).toBe(204);
}

test.beforeEach(async ({ request }) => {
  await resetBody(request);
  await resetLoads(request);
});

test.afterEach(async ({ request }) => {
  await resetBody(request);
  await resetLoads(request);
});

const share = (page: Page, name: string) => dialog(page, name);

async function openFromBodyProfile(page: Page) {
  await page.goto('/settings');
  await page
    .getByRole('region', { name: 'Body profile' })
    .getByRole('link', { name: /^Bodyweight exercises/ })
    .click();
  await expect(page).toHaveURL(/\/settings\/bodyweight-exercises$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bodyweight exercises' })).toBeVisible();
}

test('one share, set in the body profile and changed in the exercise, is the same value', async ({
  page,
  request,
}) => {
  const pushUp = await createExercise(request, 'Push-up');
  await openFromBodyProfile(page);
  await expect(page.getByText('No bodyweight exercises yet')).toBeVisible();

  await page.getByRole('button', { name: 'Add exercise' }).click();
  await dialog(page, 'Choose an exercise').getByRole('button', { name: pushUp.name }).click();
  const added = share(page, pushUp.name);
  await expect(added.getByRole('radio', { name: 'Bodyweight' })).toBeChecked();
  await added
    .getByLabel('Like in the study')
    .selectOption({ label: 'Push-up, feet raised 30 cm · 70 %' });
  await expect(added.getByLabel('Share from')).toHaveValue('study');
  await expect(added.getByText('70 % of your bodyweight')).toBeVisible();
  await added.getByRole('button', { name: 'Save' }).click();

  const row = page.getByRole('main').getByRole('button', { name: new RegExp(pushUp.name) });
  await expect(row).toContainText('Bodyweight · 70 % · study');
  await expect
    .poll(() => loadOf(request, pushUp.id))
    .toEqual({ kind: 'bodyweight', sharePct: 70, origin: 'study', studyRow: 'pushUpFeet30' });

  await page.goto('/settings');
  await expect(
    page
      .getByRole('region', { name: 'Body profile' })
      .getByRole('link', { name: /^Bodyweight exercises/ }),
  ).toContainText('1 exercise');

  await page.goto('/exercises');
  const listed = page.getByRole('main').getByRole('button', { name: new RegExp(pushUp.name) });
  await expect(listed).toContainText('Bodyweight · 70 % · study');
  await listed.click();
  await dialog(page, 'Edit exercise').getByRole('button', { name: /^Load/ }).click();
  const edit = share(page, pushUp.name);
  await edit.getByLabel('Share from').selectOption('typed');
  await edit.getByRole('textbox', { name: 'Share (%)' }).fill('80');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(dialog(page, 'Edit exercise').getByRole('button', { name: /^Load/ })).toContainText(
    'Bodyweight · 80 % · typed',
  );
  await dialog(page, 'Edit exercise').getByRole('button', { name: 'Cancel' }).click();

  await page.goto('/settings/bodyweight-exercises');
  await expect(
    page.getByRole('main').getByRole('button', { name: new RegExp(pushUp.name) }),
  ).toContainText('Bodyweight · 80 % · typed');
  await page
    .getByRole('main')
    .getByRole('button', { name: new RegExp(pushUp.name) })
    .click();
  await share(page, pushUp.name)
    .getByRole('group', { name: 'Load' })
    .getByText('Weights', { exact: true })
    .click();
  await share(page, pushUp.name).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('No bodyweight exercises yet')).toBeVisible();
  await expect.poll(() => loadOf(request, pushUp.id)).toEqual({ kind: 'weights' });
});

test('measuring needs a weigh-in and a reading no more than it; calculated follows a measured push-up', async ({
  page,
  request,
}) => {
  const pushUp = await createExercise(request, 'Push-up');
  const knees = await createExercise(request, 'Knee push-up');
  await setLoad(request, knees.id, {
    kind: 'bodyweight',
    sharePct: 49,
    origin: 'study',
    studyRow: 'pushUpKnees',
  });
  await page.goto('/settings/bodyweight-exercises');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await dialog(page, 'Choose an exercise').getByRole('button', { name: pushUp.name }).click();
  let open = share(page, pushUp.name);
  await open.getByLabel('Share from').selectOption('measured');
  await expect(
    open.getByText('Add a weigh-in first: the reading is divided by your latest one.'),
  ).toBeVisible();
  await expect(open.getByRole('button', { name: 'Save' })).toBeDisabled();
  await open.getByRole('button', { name: 'Cancel' }).click();

  await addEntry(request, { kind: 'weight', measuredOn: daysAgo(1), value: 80 });
  await page.reload();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await dialog(page, 'Choose an exercise').getByRole('button', { name: pushUp.name }).click();
  open = share(page, pushUp.name);
  await open.getByLabel('Like in the study').selectOption('pushUp');
  await open.getByLabel('Share from').selectOption('measured');
  await expect(
    open.getByText('Hands on the scale in the start position. Your latest weigh-in: 80 kg'),
  ).toBeVisible();
  await open.getByRole('textbox', { name: 'Scale reading (kg)' }).fill('90');
  await open.getByRole('textbox', { name: 'Scale reading (kg)' }).blur();
  await expect(
    open.getByText('The reading can’t be more than your latest weigh-in.'),
  ).toBeVisible();
  await expect(open.getByRole('button', { name: 'Save' })).toBeDisabled();
  await open.getByRole('textbox', { name: 'Scale reading (kg)' }).fill('48');
  await open.getByRole('textbox', { name: 'Scale reading (kg)' }).blur();
  await open.getByRole('textbox', { name: 'Scale reading (kg)' }).fill('0.3');
  await open.getByRole('textbox', { name: 'Scale reading (kg)' }).blur();
  await expect(
    open.getByText('The reading is too small: less than 1 % of your latest weigh-in.'),
  ).toBeVisible();
  await expect(open.getByRole('button', { name: 'Save' })).toBeDisabled();
  await open.getByRole('textbox', { name: 'Scale reading (kg)' }).fill('48');
  await open.getByRole('textbox', { name: 'Scale reading (kg)' }).blur();
  await expect(open.getByText('60 % of your bodyweight')).toBeVisible();
  await open.getByRole('button', { name: 'Save' }).click();
  await expect
    .poll(() => loadOf(request, pushUp.id))
    .toEqual({ kind: 'bodyweight', sharePct: 60, origin: 'measured', studyRow: 'pushUp' });

  await page
    .getByRole('main')
    .getByRole('button', { name: new RegExp(knees.name) })
    .click();
  open = share(page, knees.name);
  await open.getByLabel('Share from').selectOption('calculated');
  // 60 × 49 ÷ 64 = 45.9
  await expect(open.getByText('46 % of your bodyweight')).toBeVisible();
  await open.getByRole('button', { name: 'About Bodyweight share' }).click();
  await expect(page.getByText(/Wurm et al\. \(2010\)/)).toBeVisible();
  await expect(page.getByText(/is its own exercise/)).toBeVisible();
});

test("a Bodyweight exercise's 1RM counts the weigh-in within 30 days, also one added on a past date", async ({
  page,
  request,
}) => {
  const pullUp = await createExercise(request, 'Pull-up');
  const day = daysAgo(10);
  const id = randomUUID();
  const weId = randomUUID();
  await request.post('/api/workouts', {
    data: {
      id,
      startedAt: new Date(`${day}T10:00:00`).toISOString(),
      timezone: 'Europe/Amsterdam',
    },
  });
  await request.post(`/api/workouts/${id}/exercises`, {
    data: { id: weId, exerciseId: pullUp.id },
  });
  await request.post(`/api/workout-exercises/${weId}/sets`, {
    data: { id: randomUUID(), weightKg: 0, reps: 8, rir: null },
  });
  await request.patch(`/api/workouts/${id}`, {
    data: { endedAt: new Date(`${day}T11:00:00`).toISOString() },
  });
  await setLoad(request, pullUp.id, {
    kind: 'bodyweight',
    sharePct: 100,
    origin: 'typed',
    studyRow: null,
  });
  await addEntry(request, { kind: 'weight', measuredOn: daysAgo(45), value: 80 });

  await page.goto('/records');
  const records = page.getByRole('main').getByRole('listitem').filter({ hasText: pullUp.name });
  await expect(records).toContainText('8 reps');
  await expect(records).not.toContainText('99.3');

  await addEntry(request, { kind: 'weight', measuredOn: daysAgo(15), value: 80 });
  await page.reload();
  // 80 kg × 8 → 80 ÷ (1.0278 − 0.0278 × 8) = 99.3 kg
  await expect(records.getByText('99.3', { exact: true })).toBeVisible();
});

test('a share set with the server unreachable shows at once and syncs later', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60_000);
  const pushUp = await createExercise(request, 'Push-up');
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  await page.goto('/settings/bodyweight-exercises');
  await expect(page.getByText('No bodyweight exercises yet')).toBeVisible();

  serverDown = true;
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await dialog(page, 'Choose an exercise').getByRole('button', { name: pushUp.name }).click();
  await share(page, pushUp.name).getByLabel('Like in the study').selectOption('pushUp');
  await share(page, pushUp.name).getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByRole('main').getByRole('button', { name: new RegExp(pushUp.name) }),
  ).toContainText('Bodyweight · 64 % · study');
  expect((await loadOf(request, pushUp.id))?.kind).toBe('weights');

  serverDown = false;
  await announceOnline(page);
  await expect.poll(async () => (await loadOf(request, pushUp.id))?.sharePct).toBe(64);
});

test('with no exercises at all, the chooser says where to add them', async ({ page }) => {
  await page.route('**/api/exercises', (route) => route.fulfill({ json: { exercises: [] } }));
  await page.goto('/settings/bodyweight-exercises');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await expect(
    dialog(page, 'Choose an exercise').getByText(
      'No exercises yet: add them on the Exercises tab.',
    ),
  ).toBeVisible();
});

for (const theme of ['dark', 'light'] as const) {
  test(`the page and the dialog are accessible in the ${theme} theme, and fit 320 px in Dutch`, async ({
    page,
    request,
  }) => {
    await request.patch('/api/settings', { data: { theme, language: 'nl' } });
    const pushUp = await createExercise(request, 'Opdrukken');
    await setLoad(request, pushUp.id, {
      kind: 'bodyweight',
      sharePct: 64,
      origin: 'study',
      studyRow: 'pushUp',
    });
    await addEntry(request, { kind: 'weight', measuredOn: daysAgo(1), value: 80 });
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/settings/bodyweight-exercises');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Lichaamsgewichtoefeningen' }),
    ).toBeVisible();
    await expectAccessible(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    for (const target of await page.locator('main a:visible, main button:visible').all()) {
      expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    await page
      .getByRole('main')
      .getByRole('button', { name: new RegExp(pushUp.name) })
      .click();
    const open = share(page, pushUp.name);
    await expect(open.getByText('Lichaamsgewicht · 64 % · onderzoek')).toBeHidden();
    await expect(open.getByText('64 % van je lichaamsgewicht')).toBeVisible();
    await expectAccessible(page);
    await open.getByLabel('Aandeel uit').selectOption('measured');
    await expect(open.getByRole('textbox', { name: 'Weegschaal (kg)' })).toBeVisible();
    await expectAccessible(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  });
}
