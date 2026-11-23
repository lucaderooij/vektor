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
  await page.goto('/workouts');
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
  await page.goto('/workouts');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  expect(await rootVariable(page, '--app-height')).toBe('100dvh');
});

for (const path of ['/workouts', '/exercises', '/settings']) {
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

test('a notice starts below the blurred zone, and the title keeps its space under it', async ({
  page,
  context,
}) => {
  await asInstalledApp(page);
  await page.goto('/exercises');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText("You're offline.")).toBeVisible();

  expect(await top(page, '.notice')).toBeGreaterThanOrEqual(CLEAR);
  const notice = await page.locator('.notice').first().boundingBox();
  const title = await page.locator('main h1').boundingBox();
  expect((title?.y ?? 0) - ((notice?.y ?? 0) + (notice?.height ?? 0))).toBeGreaterThanOrEqual(20);
});

test('a dialog opens below the blurred zone', async ({ page }) => {
  await asInstalledApp(page);
  await page.goto('/design');
  await page.getByRole('button', { name: 'Delete workout' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  expect(await top(page, 'dialog[open]')).toBeGreaterThanOrEqual(CLEAR);
});

for (const theme of ['dark', 'light']) {
  test(`scrolled content passes under a solid band, not through the blur (${theme})`, async ({
    page,
  }) => {
    await asInstalledApp(page);
    await page.goto('/design');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate((chosen) => {
      document.documentElement.dataset['theme'] = chosen;
    }, theme);
    await page.evaluate(() => {
      window.scrollTo(0, 300);
    });

    const band = await page.evaluate((y) => {
      const el = document.elementFromPoint(innerWidth / 2, y);
      const box = el?.getBoundingClientRect();
      const style = el && getComputedStyle(el);
      return {
        top: box?.top,
        bottom: box?.bottom,
        width: box?.width === innerWidth,
        position: style?.position,
        isGround: style?.backgroundColor === getComputedStyle(document.body).backgroundColor,
      };
    }, CLEAR - 1);
    expect(band).toEqual({
      top: 0,
      bottom: CLEAR,
      width: true,
      position: 'fixed',
      isGround: true,
    });
  });
}

test('keyboard focus is scrolled clear of the band', async ({ page }) => {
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
  await page.goto('/workouts');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  expect(await page.locator('.top-band').evaluate((el) => el.clientHeight)).toBe(0);
});

test('a browser tab has no zone and no band', async ({ page }) => {
  await page.goto('/design');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await expect(page.locator('.top-band')).toBeHidden();
  expect(
    await page.evaluate(
      () => getComputedStyle(document.querySelector('main') as Element).paddingTop,
    ),
  ).toBe('0px');
});
