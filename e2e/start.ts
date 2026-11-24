import { expect, type Page } from '@playwright/test';

/** Starts a free-form workout on Home, which asks what to start when there are routines. */
export async function startFreeForm(page: Page): Promise<void> {
  const start = page.getByRole('button', { name: 'Start workout' });
  await expect(start).toBeEnabled({ timeout: 15_000 });
  const asks = (await start.getAttribute('aria-haspopup')) === 'dialog';
  await start.click();
  if (asks) {
    await page
      .getByRole('dialog', { name: 'Start workout' })
      .getByRole('button', { name: /^Free-form workout/ })
      .click();
  }
  await expect(page).toHaveURL(/\/workout$/);
}

/** Right after a workout was ended Home lets taps go, so that a double tap starts nothing. */
export const GUARD_MS = 600;
