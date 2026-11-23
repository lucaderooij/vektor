import type { Page } from '@playwright/test';

/**
 * Tells the app the connection is back, as a phone does, so it syncs at once. For tests that
 * check something else than the app's own retry (covered by offline.spec.ts on Android).
 */
export async function announceOnline(page: Page) {
  await page.evaluate(() => {
    window.dispatchEvent(new Event('online'));
  });
}
