import type { Page } from '@playwright/test';

/**
 * Waits until nothing moves or fades any more, such as a set that was just logged: what is checked
 * in the middle of that is faded, by chance.
 */
export async function settled(page: Page) {
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)));
  });
}
