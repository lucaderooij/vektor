import { expect, test, type Page } from '@playwright/test';

// The installed iPhone app. Two things iOS does there can't be reproduced here, so these tests
// check what prevents them (see the comments in app.css): the tab bar raised by the height of the
// status bar at launch, and a blur over the top of the page.

/** iOS sets navigator.standalone in an installed app, and nowhere else. */
async function asInstalledApp(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true });
  });
}

const appHeight = (page: Page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--app-height').trim(),
  );

test('in the installed app a page is as tall as the whole screen', async ({ page }) => {
  await asInstalledApp(page);
  await page.goto('/workouts');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // dvh leaves out the status bar at launch; lvh is the whole screen.
  expect(await appHeight(page)).toBe('100lvh');
  // The page really follows it: a short page is stretched to that height.
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--app-height', '3000px');
  });
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(3000);
});

test('in a browser tab a page is as tall as what the browser leaves visible', async ({ page }) => {
  await page.goto('/workouts');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  expect(await appHeight(page)).toBe('100dvh');
});

/** WebKit's rule: what it finds 4 px under the middle of the top edge (fixedContainerEdges). */
const topEdge = (page: Page) =>
  page.evaluate(() => {
    let el = document.elementFromPoint(innerWidth / 2, 4);
    while (el && !['fixed', 'sticky'].includes(getComputedStyle(el).position)) {
      el = el.parentElement;
    }
    if (!el) return null;
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return {
      top: box.top,
      wide: box.width >= innerWidth * 0.9,
      tall: box.height > 10,
      background: style.backgroundColor,
      ground: getComputedStyle(document.body).backgroundColor,
      backdropFilter: style.backdropFilter || 'none',
    };
  });

for (const theme of ['dark', 'light']) {
  test(`in the installed app a solid strip keeps the iOS blur away (${theme})`, async ({
    page,
  }) => {
    await asInstalledApp(page);
    await page.addInitScript(
      (saved) => {
        localStorage.setItem('vektor-settings', JSON.stringify(saved));
      },
      {
        weightUnit: 'kg',
        effortUnit: 'rir',
        theme,
        language: 'en',
        timezone: null,
      },
    );
    // The server's settings would switch the theme back.
    await page.route('**/api/settings', (route) => route.abort('connectionrefused'));
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const edge = await topEdge(page);
    expect(edge).toMatchObject({ top: 0, wide: true, tall: true, backdropFilter: 'none' });
    expect(edge?.background).toBe(edge?.ground);
    expect(edge?.background).toBe(theme === 'dark' ? 'rgb(13, 10, 18)' : 'rgb(247, 245, 250)');

    // Nothing is hidden behind it, and it stays when the page scrolls.
    const strip = await page.locator('.edge-strip').boundingBox();
    const title = await page.getByRole('heading', { level: 1 }).boundingBox();
    expect(title?.y).toBeGreaterThanOrEqual((strip?.y ?? 0) + (strip?.height ?? 0));
    await page.evaluate(() => {
      window.scrollTo(0, 200);
    });
    expect((await topEdge(page))?.top).toBe(0);
  });
}

for (const theme of ['dark', 'light']) {
  test(`an open dialog in the installed app keeps the iOS blur away too (${theme})`, async ({
    page,
  }) => {
    await asInstalledApp(page);
    await page.goto('/design');
    await page.evaluate((chosen) => {
      document.documentElement.dataset['theme'] = chosen;
    }, theme);
    await page.getByRole('button', { name: 'Delete workout' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete this workout?' });
    await expect(dialog).toBeVisible();

    // Everything behind an open dialog is inert, the page's strip too: the dialog has its own.
    const edge = await topEdge(page);
    expect(edge).toMatchObject({ top: 0, wide: true, tall: true, backdropFilter: 'none' });
    // Its colour is the dimmed ground around it, and solid: it can't be seen.
    const colours = await page.evaluate(() => {
      const context = document.createElement('canvas').getContext('2d');
      const strip = document.querySelector('dialog .edge-strip');
      const open = document.querySelector('dialog');
      if (!context || !strip || !open) return null;
      const paint = (...fills: string[]) => {
        context.clearRect(0, 0, 1, 1);
        for (const fill of fills) {
          context.fillStyle = fill;
          context.fillRect(0, 0, 1, 1);
        }
        return [...context.getImageData(0, 0, 1, 1).data];
      };
      return {
        strip: paint(getComputedStyle(strip).backgroundColor),
        around: paint(
          getComputedStyle(document.body).backgroundColor,
          getComputedStyle(open, '::backdrop').backgroundColor,
        ),
      };
    });
    expect(colours?.strip[3]).toBe(255);
    for (const channel of [0, 1, 2]) {
      expect(
        Math.abs((colours?.strip[channel] ?? 0) - (colours?.around[channel] ?? 255)),
      ).toBeLessThanOrEqual(1);
    }

    // It leaves the dialog alone, and goes with it.
    const strip = await page.locator('dialog .edge-strip').boundingBox();
    const box = await dialog.boundingBox();
    expect(box?.y).toBeGreaterThanOrEqual((strip?.y ?? 0) + (strip?.height ?? 0));
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('dialog .edge-strip')).toBeHidden();
    expect((await topEdge(page))?.background).toBe((await topEdge(page))?.ground);
  });
}

test('a browser tab has no strip', async ({ page }) => {
  await page.goto('/workouts');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await expect(page.locator('.edge-strip')).toBeHidden();

  await page.goto('/design');
  await page.getByRole('button', { name: 'Delete workout' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('dialog .edge-strip')).toBeHidden();
});
