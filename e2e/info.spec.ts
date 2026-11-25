import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

// What explains something is behind an i beside it, with its source, and never shown outright.

const DEFAULTS = { weightUnit: 'kg', effortUnit: 'rir', theme: 'dark', language: 'en' };
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const VOLUME = {
  name: 'About Volume',
  title: 'Volume',
  text: 'Volume is weight × reps, added up over all sets; bodyweight counts as 0.',
  source: 'McBride et al. (2009)',
};
const PLACES = [
  { path: '/', beside: 'Volume', ...VOLUME },
  { path: '/progress', beside: 'Volume', ...VOLUME },
  { path: '/totals', beside: 'Volume', ...VOLUME },
  {
    path: '/records',
    beside: 'Est. 1RM',
    name: 'About Estimated 1RM',
    title: 'Estimated 1RM',
    text: 'weight ÷ (1.0278 − 0.0278 × reps). The formula is for sets to failure',
    source: 'Brzycki (1993), J Phys Educ Recreat Dance 64(1):88–90; Reynolds et al. (2006)',
  },
  {
    path: '/settings',
    beside: 'Effort',
    name: 'About RIR and RPE',
    title: 'RIR and RPE',
    text: 'RIR counts the reps you had left',
    source: 'Zourdos et al. (2016)',
  },
];

const EXERCISE = {
  id: randomUUID(),
  name: 'Bench press',
  createdAt: '2026-11-01T08:00:00Z',
  updatedAt: '2026-11-01T08:00:00Z',
  favourite: false,
};

test.beforeEach(async ({ request, page }) => {
  await request.patch('/api/settings', { data: DEFAULTS });
  await page.route('**/api/exercises', (route) =>
    route.fulfill({ json: { exercises: [EXERCISE] } }),
  );
  await page.route('**/api/workouts/rows', (route) =>
    route.fulfill({
      json: {
        workouts: [
          {
            id: randomUUID(),
            startedAt: '2026-11-01T08:00:00Z',
            endedAt: '2026-11-01T09:00:00Z',
            timezone: 'Europe/Amsterdam',
            routineId: null,
            routineName: null,
            exerciseCount: 1,
            setCount: 1,
            exerciseIds: [EXERCISE.id],
            lifts: [{ exerciseId: EXERCISE.id, sets: [[80, 8]] }],
            volumeKg: 640,
          },
        ],
      },
    }),
  );
});

test.afterEach(async ({ request }) => {
  await request.patch('/api/settings', { data: DEFAULTS });
});

for (const { path, beside, name, title, text, source } of PLACES) {
  test(`${path} explains ${title} when its i is pressed`, async ({ page }) => {
    await page.goto(path);
    const info = page.getByRole('button', { name, exact: true });
    await expect(info).toHaveCount(1);
    await expect(page.getByText(text)).toHaveCount(0);
    await expect(page.getByText(source)).toHaveCount(0);

    // What is still loading would move it between two measurements.
    await page.waitForLoadState('networkidle');
    // Small, beside what it explains, and still easy to press.
    const target = await info.boundingBox();
    const icon = await info.locator('svg').boundingBox();
    const word = await page
      .getByRole('main')
      .getByText(beside, { exact: true })
      .first()
      .evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const { right, top, bottom } = range.getBoundingClientRect();
        return { right, middle: (top + bottom) / 2 };
      });
    if (!target || !icon) throw new Error('No layout');
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(icon.width).toBeLessThanOrEqual(18);
    expect(icon.x - word.right).toBeGreaterThanOrEqual(2);
    expect(icon.x - word.right).toBeLessThanOrEqual(12);
    expect(Math.abs(icon.y + icon.height / 2 - word.middle)).toBeLessThanOrEqual(3);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

    await info.click();
    const dialog = page.getByRole('dialog', { name: title, exact: true });
    await expect(dialog).toContainText(text);
    await expect(dialog).toContainText(source);
    // Set as a dialog, whatever it is beside: all of it is there, and not in small capitals.
    await expect(dialog).toHaveCSS('text-transform', 'none');
    await expect(dialog.getByText(text)).toHaveCSS('font-size', '15px');
    await expect(dialog.getByText(text)).toHaveCSS('font-weight', '400');
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
    await expect(info).toBeFocused();
    // It opened nothing else.
    expect(new URL(page.url()).pathname).toBe(path);
  });
}

test('in Dutch and light, at 320 px', async ({ page, request }) => {
  await request.patch('/api/settings', { data: { theme: 'light', language: 'nl' } });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/progress');
  await page.getByRole('button', { name: 'Over Volume' }).click();
  await expect(page.getByRole('dialog', { name: 'Volume' })).toContainText(
    'Volume is gewicht × herhalingen',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const dialog = page.getByRole('dialog');
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
});
