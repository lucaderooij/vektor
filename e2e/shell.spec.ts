import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations).toEqual([]);
}

function mainNav(page: Page) {
  return page.getByRole('navigation', { name: 'Main' });
}

test('the start page is Home', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
  // Only Home: its path is the start of every other one.
  const current = mainNav(page).locator('[aria-current="page"]');
  await expect(current).toHaveText('Home');
  await mainNav(page).getByRole('link', { name: 'Routines' }).click();
  await expect(current).toHaveText('Routines');
});

test('the tabs switch between Routines and Exercises', async ({ page }) => {
  await page.goto('/routines');

  await mainNav(page).getByRole('link', { name: 'Exercises' }).click();

  await expect(page).toHaveURL(/\/exercises$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Exercises' })).toBeVisible();
  await expect(mainNav(page).getByRole('link', { name: 'Exercises' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(mainNav(page).getByRole('link', { name: 'Routines' })).not.toHaveAttribute(
    'aria-current',
  );
});

test('there are five tabs; a workout and History belong to Home', async ({ page }) => {
  for (const path of ['/history', '/workout', '/workouts/00000000-0000-4000-8000-000000000000']) {
    await page.goto(path);
    await expect(mainNav(page).getByRole('link')).toHaveText([
      'Home',
      'Routines',
      'Exercises',
      'Progress',
      'Settings',
    ]);
    await expect(mainNav(page).locator('[aria-current="page"]')).toHaveText('Home');
  }
});

test('Workouts is gone: its address finds nothing and leads to Home', async ({ page }) => {
  await page.goto('/workouts');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await expect(mainNav(page).locator('[aria-current="page"]')).toHaveCount(0);

  await page.getByRole('link', { name: 'Go to Home' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
});

test('phones get a bottom tab bar, desktop a side rail', async ({ page, isMobile }) => {
  await page.goto('/');
  const viewport = page.viewportSize();
  const box = await mainNav(page).boundingBox();
  if (!viewport || !box) throw new Error('No layout');

  if (isMobile) {
    expect(Math.round(box.y + box.height)).toBe(viewport.height);
    expect(box.width).toBe(viewport.width);
  } else {
    expect(box.x).toBe(0);
    expect(box.height).toBe(viewport.height);
    expect(box.width).toBeLessThan(viewport.width / 3);
  }
});

test('nav targets are at least 44 px', async ({ page }) => {
  await page.goto('/');

  for (const link of await mainNav(page).getByRole('link').all()) {
    const box = await link.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
});

test('content is never hidden behind the tab bar', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only phones have a bottom bar');
  await page.goto('/design');
  const last = page.getByTestId('design-end');
  await expect(last).toBeAttached();
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect
    .poll(() => page.evaluate(() => window.scrollY + window.innerHeight))
    .toBeGreaterThanOrEqual(await page.evaluate(() => document.documentElement.scrollHeight - 1));

  const navBox = await mainNav(page).boundingBox();
  const lastBox = await last.boundingBox();
  if (!navBox || !lastBox) throw new Error('No layout');
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(navBox.y);
});

test('a typed comma decimal is accepted by the stepper', async ({ page }) => {
  await page.goto('/design');
  const weight = page.getByRole('textbox', { name: 'Weight (kg)' });

  await weight.fill('82,5');
  await weight.blur();
  await expect(weight).toHaveValue('82.5');

  await page.getByRole('button', { name: 'Increase weight' }).click();
  await expect(weight).toHaveValue('85');
});

test('keyboard focus on a stepper field is visible', async ({ page }) => {
  await page.goto('/design');
  const weight = page.getByRole('textbox', { name: 'Weight (kg)' });

  await weight.focus();

  // The stepper frame turns violet (#a78bfa) while its field has focus.
  const frame = weight.locator('xpath=..');
  await expect(frame).toHaveCSS('border-top-color', 'rgb(167, 139, 250)');
});

test('an invalid typed value is restored on blur', async ({ page }) => {
  await page.goto('/design');
  const reps = page.getByRole('textbox', { name: 'Reps', exact: true });
  const before = await reps.inputValue();

  await reps.fill('abc');
  await reps.blur();

  await expect(reps).toHaveValue(before);
});

test('the dialog traps focus, closes on Escape and returns focus', async ({ page }) => {
  await page.goto('/design');
  const trigger = page.getByRole('button', { name: 'Delete workout' });

  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Delete this workout?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

for (const path of [
  '/',
  '/history',
  '/exercises',
  '/progress',
  '/totals',
  '/settings',
  '/design',
]) {
  test(`${path} has no accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoAxeViolations(page);
  });
}

test('unknown API routes answer with a JSON 404', async ({ request }) => {
  const response = await request.get('/api/nope');

  expect(response.status()).toBe(404);
  expect(await response.json()).toMatchObject({ error: { code: 'not_found' } });
});

test('a deep link loads the app shell', async ({ page }) => {
  const response = await page.goto('/exercises');

  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'Exercises' })).toBeVisible();
});
