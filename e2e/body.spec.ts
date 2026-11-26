import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, resetBody, serverSettings } from './body.ts';

test.beforeEach(async ({ request }) => {
  await resetBody(request);
});

test.afterEach(async ({ request }) => {
  await resetBody(request);
});

const section = (page: Page) => page.getByRole('region', { name: 'Body profile' });
const row = (page: Page, name: RegExp) => section(page).getByRole('button', { name });

test.describe('the Body profile section', () => {
  test('is above the display choices, with nothing entered', async ({ page }) => {
    await page.goto('/settings');
    await expect(section(page)).toBeVisible();
    for (const name of [/^Height/, /^Birth date/]) {
      await expect(row(page, name)).toContainText('Not entered');
    }
    for (const name of [/^Weight/, /^Body fat/]) {
      await expect(section(page).getByRole('link', { name })).toContainText('Not entered');
    }
    await expect(page.getByRole('radio', { name: 'Not stated', exact: true })).toBeChecked();
    const profile = await section(page).boundingBox();
    const units = await page.getByRole('group', { name: 'Units' }).boundingBox();
    expect(profile && units && profile.y < units.y).toBe(true);
  });

  test('saves the sex, the height and the birth date, and clears them', async ({
    page,
    request,
  }) => {
    await page.goto('/settings');
    await page.getByRole('group', { name: 'Sex' }).getByText('Female', { exact: true }).click();
    await expect.poll(async () => (await serverSettings(request)).sex).toBe('female');

    await row(page, /^Height/).click();
    const dialog = page.getByRole('dialog', { name: 'Height' });
    await dialog.getByRole('textbox', { name: 'Height (cm)' }).fill('182');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(row(page, /^Height/)).toContainText('182 cm');
    await expect.poll(async () => (await serverSettings(request)).heightCm).toBe(182);

    await row(page, /^Birth date/).click();
    const birth = page.getByRole('dialog', { name: 'Birth date' });
    await birth.getByLabel('Birth date').fill('1995-03-04');
    await birth.getByRole('button', { name: 'Save' }).click();
    await expect(row(page, /^Birth date/)).toContainText('4 Mar 1995');
    await expect(row(page, /^Birth date/)).toContainText(/\d+ years/);
    await expect.poll(async () => (await serverSettings(request)).birthDate).toBe('1995-03-04');

    await page.reload();
    await expect(row(page, /^Height/)).toContainText('182 cm');
    await expect(page.getByRole('radio', { name: 'Female', exact: true })).toBeChecked();

    await row(page, /^Height/).click();
    await page
      .getByRole('dialog', { name: 'Height' })
      .getByRole('button', { name: 'Clear' })
      .click();
    await expect(row(page, /^Height/)).toContainText('Not entered');
    await expect.poll(async () => (await serverSettings(request)).heightCm).toBeNull();
  });

  test('takes and shows the height in feet and inches with imperial', async ({ page, request }) => {
    await request.patch('/api/settings', { data: { weightUnit: 'lb' } });
    await page.goto('/settings');
    await row(page, /^Height/).click();
    const dialog = page.getByRole('dialog', { name: 'Height' });
    await dialog.getByRole('textbox', { name: 'Feet (ft)' }).fill('5');
    await dialog.getByRole('textbox', { name: 'Inches (in)' }).fill('11');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(row(page, /^Height/)).toContainText('5 ft 11 in');
    await expect.poll(async () => (await serverSettings(request)).heightCm).toBe(180.34);
    await page.reload();
    await expect(row(page, /^Height/)).toContainText('5 ft 11 in');
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`is accessible in the ${theme} theme, and fits 320 px in Dutch`, async ({
      page,
      request,
    }) => {
      await request.patch('/api/settings', {
        data: { theme, language: 'nl', heightCm: 182, birthDate: '1995-03-04' },
      });
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto('/settings');
      await expect(page.getByRole('region', { name: 'Lichaamsprofiel' })).toBeVisible();
      await expectAccessible(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
      );
      const options = page.getByRole('group', { name: 'Geslacht' }).locator('label');
      const tooWide = await options.evaluateAll(
        (all) => all.filter((el) => el.scrollWidth > el.clientWidth).length,
      );
      expect(tooWide).toBe(0);
      await page
        .getByRole('region', { name: 'Lichaamsprofiel' })
        .getByRole('button', { name: /^Lengte/ })
        .click();
      await expectAccessible(page);
    });
  }
});
