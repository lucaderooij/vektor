import { expect, test, type Page } from '@playwright/test';
import {
  addEntry,
  daysAgo,
  dialog,
  entries,
  expectAccessible,
  openReminder,
  resetBody,
  serverSettings,
} from './body.ts';
import { announceOnline } from './online.ts';

test.beforeEach(async ({ request }) => {
  await resetBody(request);
});

test.afterEach(async ({ request }) => {
  await resetBody(request);
});

const history = (page: Page, name = 'History') => page.getByRole('region', { name });
const today = () => daysAgo(0);

test('a weigh-in starts today at 75 kg, the next at the latest, and shows', async ({
  page,
  request,
}) => {
  await page.goto('/settings');
  await page
    .getByRole('region', { name: 'Body profile' })
    .getByRole('link', { name: /^Weight/ })
    .click();
  await expect(page).toHaveURL(/\/settings\/weight$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Weight' })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Settings' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('No weigh-ins yet.')).toBeVisible();

  await page.getByRole('button', { name: 'Add weigh-in' }).click();
  const add = dialog(page, 'Add weigh-in');
  await expect(add.getByLabel('Date')).toHaveValue(today());
  await expect(add.getByRole('textbox', { name: 'Weight (kg)' })).toHaveValue('75');
  await add.getByRole('textbox', { name: 'Weight (kg)' }).fill('80.4');
  await add.getByRole('button', { name: 'Save' }).click();
  await expect(history(page).getByRole('button')).toHaveCount(1);
  await expect(history(page)).toContainText('80.4 kg');
  await expect
    .poll(async () => (await entries(request)).map((e) => [e.measuredOn, e.value]))
    .toEqual([[today(), 80.4]]);

  await page.getByRole('button', { name: 'Add weigh-in' }).click();
  await expect(
    dialog(page, 'Add weigh-in').getByRole('textbox', { name: 'Weight (kg)' }),
  ).toHaveValue('80.4');
  await dialog(page, 'Add weigh-in').getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('link', { name: 'Settings' }).first().click();
  await expect(
    page.getByRole('region', { name: 'Body profile' }).getByRole('link', { name: /^Weight/ }),
  ).toContainText('80.4 kg');
});

test('the reminder is on top, then the history, its newest five first; add is in the bar at the bottom', async ({
  page,
  request,
}) => {
  for (let n = 0; n < 7; n++) {
    await addEntry(request, { kind: 'weight', measuredOn: daysAgo(n * 7), value: 80 + n });
  }
  await page.goto('/settings/weight');
  const rows = history(page).getByRole('listitem');
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toContainText('80 kg');
  await expect(rows.last()).toContainText('84 kg');

  const more = page.getByRole('button', { name: 'Show all (7)' });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await more.click();
  await expect(rows).toHaveCount(7);
  const fewer = page.getByRole('button', { name: 'Show fewer' });
  await expect(fewer).toHaveAttribute('aria-expanded', 'true');
  await fewer.click();
  await expect(rows).toHaveCount(5);

  // The reminder comes before the history (the owner, 2026-11-27); the button stays in reach at the bottom.
  const historyBox = await history(page).boundingBox();
  const reminderBox = await page.getByRole('button', { name: /^Reminder/ }).boundingBox();
  expect(historyBox && reminderBox && reminderBox.y < historyBox.y).toBe(true);
  const add = page.getByRole('button', { name: 'Add weigh-in' });
  const addBox = await add.boundingBox();
  const viewport = page.viewportSize();
  expect(addBox && viewport && addBox.y + addBox.height).toBeGreaterThan(
    (viewport?.height ?? 0) - 200,
  );
  expect(await add.evaluate((el) => getComputedStyle(el.closest('.fixed') ?? el).position)).toBe(
    'fixed',
  );
});

test('the reminder is a closed row with a summary, opened to change it', async ({
  page,
  request,
}) => {
  await page.goto('/settings/weight');
  const row = page.getByRole('button', { name: /^Reminder/ });
  await expect(row).toHaveAttribute('aria-expanded', 'false');
  await expect(row).toContainText('Off');
  await expect(page.getByRole('group', { name: 'Reminder' })).toBeHidden();

  await row.click();
  await page.getByRole('group', { name: 'Reminder' }).getByText('On', { exact: true }).click();
  await expect(row).toContainText('Opening the app · every 7 days');
  await page.getByRole('combobox', { name: 'Repeat' }).selectOption('weekly');
  await page.getByRole('combobox', { name: 'Day' }).selectOption({ label: 'Monday' });
  await expect(row).toContainText('Opening the app · every Monday');
  await expect.poll(async () => (await serverSettings(request)).weightReminderWeekday).toBe(1);

  await row.click();
  await expect(row).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('combobox', { name: 'Repeat' })).toBeHidden();
  await page.reload();
  await expect(page.getByRole('button', { name: /^Reminder/ })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await expect(page.getByRole('button', { name: /^Reminder/ })).toContainText('every Monday');
});

test('a weigh-in is changed, and deleted after confirming', async ({ page, request }) => {
  await addEntry(request, { kind: 'weight', measuredOn: daysAgo(3), value: 81 });
  await page.goto('/settings/weight');
  await history(page).getByRole('button').first().click();
  const edit = dialog(page, 'Edit weigh-in');
  await edit.getByRole('textbox', { name: 'Weight (kg)' }).fill('80.2');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(history(page)).toContainText('80.2 kg');
  await expect.poll(async () => (await entries(request))[0]?.value).toBe(80.2);

  await history(page).getByRole('button').first().click();
  await dialog(page, 'Edit weigh-in').getByRole('button', { name: 'Delete' }).click();
  const confirm = dialog(page, 'Delete this entry?');
  await expect(confirm).toContainText('80.2 kg on');
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No weigh-ins yet.')).toBeVisible();
  await expect.poll(async () => (await entries(request)).length).toBe(0);
});

test('adding on a day with an entry replaces it; moving one onto it is refused', async ({
  page,
  request,
}) => {
  await addEntry(request, { kind: 'weight', measuredOn: today(), value: 81 });
  await addEntry(request, { kind: 'weight', measuredOn: daysAgo(7), value: 82 });
  await page.goto('/settings/weight');

  await page.getByRole('button', { name: 'Add weigh-in' }).click();
  const add = dialog(page, 'Add weigh-in');
  await expect(add).toContainText('This replaces 81 kg on');
  await add.getByRole('textbox', { name: 'Weight (kg)' }).fill('80.6');
  await add.getByRole('button', { name: 'Save' }).click();
  await expect(history(page)).toContainText('80.6 kg');
  await expect(history(page).getByRole('button')).toHaveCount(2);
  await expect
    .poll(async () => (await entries(request)).map((e) => e.value).sort())
    .toEqual([80.6, 82]);

  await history(page).getByRole('button').last().click();
  const edit = dialog(page, 'Edit weigh-in');
  await edit.getByLabel('Date').fill(today());
  await expect(edit.getByRole('alert')).toContainText("There's already an entry on");
  await expect(edit.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('a weight typed in pounds shows the same again; body fat is in %', async ({
  page,
  request,
}) => {
  await request.patch('/api/settings', { data: { weightUnit: 'lb' } });
  await page.goto('/settings/weight');
  await page.getByRole('button', { name: 'Add weigh-in' }).click();
  await dialog(page, 'Add weigh-in').getByRole('textbox', { name: 'Weight (lb)' }).fill('176.4');
  await dialog(page, 'Add weigh-in').getByRole('button', { name: 'Save' }).click();
  await expect(history(page)).toContainText('176.4 lb');
  await page.reload();
  await expect(history(page)).toContainText('176.4 lb');

  await page.goto('/settings/body-fat');
  await page.getByRole('button', { name: 'Add body fat' }).click();
  const add = dialog(page, 'Add body fat');
  await expect(add.getByRole('textbox', { name: 'Body fat (%)' })).toHaveValue('20');
  await add.getByRole('textbox', { name: 'Body fat (%)' }).fill('18.5');
  await add.getByRole('button', { name: 'Save' }).click();
  await expect(history(page)).toContainText('18.5%');
  await expect
    .poll(async () => (await entries(request)).find((e) => e.kind === 'bodyFat')?.value)
    .toBe(18.5);
});

test('a reminder is turned on, every 1 to 90 days, and saved', async ({ page, request }) => {
  await page.goto('/settings/body-fat');
  const reminder = await openReminder(page);
  await reminder.getByText('On', { exact: true }).click();
  const every = page.getByRole('textbox', { name: 'Remind every (days)' });
  await expect(every).toHaveValue('30');
  await every.fill('14');
  await every.press('Enter');
  await expect
    .poll(async () => (await serverSettings(request)).bodyFatReminder)
    .toEqual({ on: true, days: 14 });
  await every.fill('120');
  await every.press('Enter');
  await expect(every).toHaveValue('90');
  await reminder.getByText('Off', { exact: true }).click();
  await expect(every).toBeHidden();
  await expect
    .poll(async () => (await serverSettings(request)).bodyFatReminder)
    .toEqual({ on: false, days: 90 });
});

test('a reminder asks at a chosen moment, every N days or weekly on a day', async ({
  page,
  request,
}) => {
  await page.goto('/settings/weight');
  await (await openReminder(page)).getByText('On', { exact: true }).click();
  const ask = page.getByRole('combobox', { name: 'Ask when' });
  await expect(ask).toHaveValue('open');
  await expect(page.getByRole('button', { name: /^About/ })).toHaveCount(0);
  await ask.selectOption({ label: 'Finishing a workout' });
  await expect
    .poll(async () => (await serverSettings(request)).weightReminderMoment)
    .toBe('workoutEnd');

  // Right after training a weigh-in reads lower: explained behind the i, with its source.
  await page.getByRole('button', { name: 'About Weighing after a workout' }).click();
  await expect(dialog(page, 'Weighing after a workout')).toContainText('Sawka et al. (2007)');
  await page.keyboard.press('Escape');

  const repeat = page.getByRole('combobox', { name: 'Repeat' });
  await expect(repeat).toHaveValue('days');
  await repeat.selectOption({ label: 'Every week' });
  await expect(page.getByRole('textbox', { name: 'Remind every (days)' })).toBeHidden();
  const day = page.getByRole('combobox', { name: 'Day' });
  await day.selectOption({ label: 'Monday' });
  await expect
    .poll(async () => {
      const s = await serverSettings(request);
      return [s.weightReminderWeekday, s.weightReminder];
    })
    .toEqual([1, { on: true, days: 7 }]);

  await repeat.selectOption({ label: 'Every number of days' });
  await expect(page.getByRole('textbox', { name: 'Remind every (days)' })).toBeVisible();
  await expect.poll(async () => (await serverSettings(request)).weightReminderWeekday).toBeNull();

  // Body fat has no i: the sweat lost changes a weigh-in.
  await page.goto('/settings/body-fat');
  await (await openReminder(page)).getByText('On', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Ask when' }).selectOption('workoutEnd');
  await expect(page.getByRole('button', { name: /^About/ })).toHaveCount(0);
});

test('a weigh-in added with the server unreachable survives reopening and syncs', async ({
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
  await page.goto('/settings/weight');
  await expect(page.getByText('No weigh-ins yet.')).toBeVisible();

  serverDown = true;
  await page.getByRole('button', { name: 'Add weigh-in' }).click();
  await dialog(page, 'Add weigh-in').getByRole('textbox', { name: 'Weight (kg)' }).fill('79.9');
  await dialog(page, 'Add weigh-in').getByRole('button', { name: 'Save' }).click();
  await expect(history(page)).toContainText('79.9 kg');
  expect(await entries(request)).toEqual([]);

  const url = page.url();
  await page.close();
  const app = await context.newPage();
  await app.goto(url);
  await expect(history(app)).toContainText('79.9 kg');

  serverDown = false;
  await announceOnline(app);
  await expect.poll(async () => (await entries(request)).map((e) => e.value)).toEqual([79.9]);
  await expect(app.getByText(/waiting to sync/)).toBeHidden();
});

test('a change to an entry deleted on another device is reported, not re-created', async ({
  page,
  request,
}) => {
  await addEntry(request, { kind: 'weight', measuredOn: daysAgo(2), value: 81 });
  await page.goto('/settings/weight');
  await expect(history(page)).toContainText('81 kg');
  // A first load saves the timezone and then refreshes: not one that is answered after the deletion.
  await page.waitForLoadState('networkidle');

  await page.route('**/api/**', (route) => route.abort());
  const [gone] = await entries(request);
  await request.delete(`/api/body-entries/${gone?.id ?? ''}`);
  await history(page).getByRole('button').first().click();
  await dialog(page, 'Edit weigh-in').getByRole('textbox', { name: 'Weight (kg)' }).fill('80');
  await dialog(page, 'Edit weigh-in').getByRole('button', { name: 'Save' }).click();
  await expect(history(page)).toContainText('80 kg');

  await page.unroute('**/api/**');
  await announceOnline(page);
  await expect(page.getByText("1 change couldn't be saved.")).toBeVisible();
  expect(await entries(request)).toEqual([]);
});

for (const theme of ['dark', 'light'] as const) {
  test(`the pages are accessible in the ${theme} theme, and fit 320 px in Dutch`, async ({
    page,
    request,
  }) => {
    await request.patch('/api/settings', {
      data: {
        theme,
        language: 'nl',
        weightReminder: { on: true, days: 7 },
        weightReminderMoment: 'workoutEnd',
        // Skipped today: these are the page's checks, not the pop-up's.
        weightReminderSkippedOn: daysAgo(0),
      },
    });
    await addEntry(request, { kind: 'weight', measuredOn: daysAgo(400), value: 80.4 });
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/settings/weight');
    await expect(page.getByRole('heading', { level: 1, name: 'Gewicht' })).toBeVisible();
    await openReminder(page, 'Herinnering');
    await expectAccessible(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    for (const target of await page.locator('main a, main button').all()) {
      const box = await target.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    await history(page, 'Geschiedenis').getByRole('button').first().click();
    await expect(dialog(page, 'Weging bewerken')).toBeVisible();
    await expectAccessible(page);
    await dialog(page, 'Weging bewerken').getByRole('button', { name: 'Verwijderen' }).click();
    await expect(dialog(page, 'Deze meting verwijderen?')).toBeVisible();
    await expectAccessible(page);
  });
}
