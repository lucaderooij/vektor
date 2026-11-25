import { expect, test, type Page } from '@playwright/test';

// The installed iPhone app. Two things iOS does there can't be reproduced here, so these tests
// check what makes them harmless (see the comments in app.css): the tab bar raised by the height
// of the status bar at launch, and the blur over the top of the screen.

/** The blur ends 33 to 36 pt below the status bar (measured); this is kept free. */
const CLEAR = 40;

/** iOS sets navigator.standalone in an installed app, and nowhere else. */
async function asInstalledApp(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true });
  });
}

const rootVariable = (page: Page, name: string) =>
  page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

const top = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())?.y;

test('in the installed app a page is as tall as the whole screen', async ({ page }) => {
  await asInstalledApp(page);
  await page.goto('/history');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // dvh leaves out the status bar at launch; lvh is the whole screen.
  expect(await rootVariable(page, '--app-height')).toBe('100lvh');
  // The page really follows it: a short page is stretched to that height.
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--app-height', '3000px');
  });
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(3000);
});

test('in a browser tab a page is as tall as what the browser leaves visible', async ({ page }) => {
  await page.goto('/history');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  expect(await rootVariable(page, '--app-height')).toBe('100dvh');
});

for (const path of ['/', '/routines', '/exercises', '/settings']) {
  test(`${path}: nothing is in the blurred zone, and the title follows it closely`, async ({
    page,
    isMobile,
  }) => {
    await asInstalledApp(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    expect(await top(page, 'main h1')).toBeGreaterThanOrEqual(CLEAR);
    // The zone replaces the header's own space above the title on a phone.
    if (isMobile) expect(await top(page, 'main h1')).toBeLessThanOrEqual(CLEAR + 4);
  });
}

test('a back link is clear of the blurred zone', async ({ page }) => {
  await asInstalledApp(page);
  await page.goto('/history');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  expect(await top(page, 'main a')).toBeGreaterThanOrEqual(CLEAR);
});

test('the connection status in the title row is clear of the blurred zone', async ({
  page,
  context,
}) => {
  await asInstalledApp(page);
  await page.goto('/exercises');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const title = await top(page, 'main h1');
  await context.setOffline(true);
  await expect(page.locator('main header').getByRole('button')).toBeVisible();

  expect(await top(page, 'main header button svg')).toBeGreaterThanOrEqual(CLEAR);
  expect(await top(page, 'main h1')).toBe(title);
});

test('a dialog opens below the blurred zone', async ({ page }) => {
  await asInstalledApp(page);
  await page.goto('/design');
  await page.getByRole('button', { name: 'Delete workout' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  expect(await top(page, 'dialog[open]')).toBeGreaterThanOrEqual(CLEAR);
});

test('scrolled content goes into the zone: nothing covers it', async ({ page }) => {
  await asInstalledApp(page);
  await page.goto('/design');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toBeVisible();
  const restingTop = (await title.boundingBox())?.y ?? 0;
  expect(restingTop).toBeGreaterThanOrEqual(CLEAR);

  // Scroll the title to the middle of the zone.
  await page.evaluate((by) => {
    window.scrollTo(0, by);
  }, restingTop - 10);

  const seen = await title.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const y = box.top + box.height / 2;
    return { y, isTitle: document.elementFromPoint(box.left + 5, y) === el };
  });
  expect(seen.y).toBeLessThan(CLEAR);
  expect(seen.isTitle).toBe(true);

  // Back at the top it is clear of the zone again.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  expect((await title.boundingBox())?.y).toBe(restingTop);
});

test('keyboard focus is scrolled clear of the zone', async ({ page }) => {
  await asInstalledApp(page);
  await page.goto('/design');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });

  const first = page.locator('main button').first();
  await first.focus();

  expect((await first.boundingBox())?.y).toBeGreaterThanOrEqual(CLEAR);
});

test('on a phone on its side there is no zone: iOS hides the status bar', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Phones only');
  await asInstalledApp(page);
  await page.setViewportSize({ width: 874, height: 402 });
  await page.goto('/history');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  expect(
    await page.evaluate(
      () => getComputedStyle(document.querySelector('main') as Element).paddingTop,
    ),
  ).toBe('0px');
});

test('a browser tab has no zone', async ({ page }) => {
  await page.goto('/design');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  expect(
    await page.evaluate(
      () => getComputedStyle(document.querySelector('main') as Element).paddingTop,
    ),
  ).toBe('0px');
});
