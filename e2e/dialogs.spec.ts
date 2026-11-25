import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';

// Every pop-up is in the middle of the screen, and the on-screen keyboard pushes it up as far as it
// must. Browsers under test have no such keyboard, so these tests report one the way phones do: the
// visual viewport gets smaller and may move (iOS, to show the field); the page stays as it is.

const GAP = 16;
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

interface Viewport {
  height: number;
  offsetTop: number;
  scale: number;
}

declare global {
  interface Window {
    /** What the visual viewport is from now on, and the event that says so. */
    report: (event: 'resize' | 'scroll', viewport: Partial<Viewport>) => void;
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const now: Partial<Viewport> = { offsetTop: 0, scale: 1 };
    const viewport = new EventTarget();
    Object.defineProperties(viewport, {
      height: { get: () => now.height ?? document.documentElement.clientHeight },
      offsetTop: { get: () => now.offsetTop },
      scale: { get: () => now.scale },
    });
    Object.defineProperty(window, 'visualViewport', { get: () => viewport });
    window.report = (event, next) => {
      Object.assign(now, next);
      viewport.dispatchEvent(new Event(event));
    };
  });
});

async function report(page: Page, event: 'resize' | 'scroll', viewport: Partial<Viewport>) {
  await page.evaluate(
    ([name, next]) => {
      window.report(name, next);
    },
    [event, viewport] as const,
  );
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('No layout.');
  return { ...box, bottom: box.y + box.height };
}

function screenOf(page: Page) {
  const size = page.viewportSize();
  if (!size) throw new Error('No viewport.');
  return size;
}

async function expectCentred(page: Page, dialog: Locator) {
  await expect(dialog).toBeVisible();
  const { width, height } = screenOf(page);
  const box = await boxOf(dialog);
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThanOrEqual(1);
  expect(Math.abs(box.y + box.height / 2 - height / 2)).toBeLessThanOrEqual(1);
}

async function editExercise(page: Page) {
  const name = `Dialogs ${randomUUID().slice(0, 8)}`;
  const created = await page.request.post('/api/exercises', { data: { id: randomUUID(), name } });
  expect(created.ok()).toBe(true);
  await page.goto('/exercises');
  await page.getByRole('button', { name }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit exercise' });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** The exercise picker of a new routine, with this many exercises to choose from. */
async function picker(page: Page, count = 30) {
  const exercises = Array.from({ length: count }, (_, n) => ({
    id: randomUUID(),
    name: `Exercise ${String(n + 1).padStart(2, '0')}`,
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
    favourite: false,
  }));
  await page.route('**/api/exercises', (route) => route.fulfill({ json: { exercises } }));
  const id = randomUUID();
  const created = await page.request.post('/api/routines', {
    data: { id, name: `Dialogs ${id.slice(0, 8)}` },
  });
  expect(created.ok()).toBe(true);
  await page.goto(`/routines/${id}`);
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add exercise' });
  await expect(dialog.getByRole('listitem')).toHaveCount(count);
  return dialog;
}

test('a pop-up is in the middle of the screen', async ({ page }) => {
  await page.goto('/design');
  await page.getByRole('button', { name: 'Delete workout' }).click();
  await expectCentred(page, page.getByRole('dialog'));
});

test('so is one with a field, and one with a whole list in it', async ({ page }) => {
  await expectCentred(page, await editExercise(page));
  await expectCentred(page, await picker(page));
});

test('it stays there when the keyboard leaves it room', async ({ page }) => {
  const dialog = await editExercise(page);
  const before = await boxOf(dialog);

  await report(page, 'resize', { height: Math.ceil(before.bottom) + GAP + 1 });

  expect(await boxOf(dialog)).toEqual(before);
});

test('the keyboard pushes it up just enough, and lets it back', async ({ page }) => {
  const dialog = await editExercise(page);
  const before = await boxOf(dialog);
  for (const covered of [10, 60]) {
    const height = before.bottom + GAP - covered;
    await report(page, 'resize', { height });

    const pushed = await boxOf(dialog);
    expect(pushed.height).toBe(before.height);
    expect(Math.abs(pushed.bottom - (height - GAP))).toBeLessThanOrEqual(1);
  }

  await report(page, 'resize', { height: screenOf(page).height });
  expect(await boxOf(dialog)).toEqual(before);
});

test('it follows what iOS moves on the screen to show the field', async ({ page }) => {
  const dialog = await editExercise(page);
  const before = await boxOf(dialog);
  await report(page, 'resize', { height: before.bottom + GAP - 60 });
  const pushed = await boxOf(dialog);

  await report(page, 'scroll', { offsetTop: 25 });

  expect(Math.abs((await boxOf(dialog)).y - (pushed.y + 25))).toBeLessThanOrEqual(1);
});

test('it fits above the keyboard: what is in it scrolls, its actions stay', async ({ page }) => {
  const dialog = await picker(page);
  const height = 420;
  await report(page, 'resize', { height });

  const box = await boxOf(dialog);
  expect(box.y).toBeGreaterThanOrEqual(GAP - 1);
  expect(box.bottom).toBeLessThanOrEqual(height - GAP + 1);
  const cancel = await boxOf(dialog.getByRole('button', { name: 'Cancel' }));
  expect(cancel.bottom).toBeLessThanOrEqual(box.bottom);
  await expect(dialog.getByRole('textbox')).toBeInViewport({ ratio: 1 });
  // The list scrolls, and nothing around it.
  const scrolling = await dialog.locator('xpath=descendant-or-self::*').evaluateAll((all) =>
    all
      .filter((el) => {
        const { overflowY } = getComputedStyle(el);
        return el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(overflowY);
      })
      .map((el) => el.tagName),
  );
  expect(scrolling).toEqual(['UL']);
  const last = dialog.getByRole('button', { name: 'Exercise 30' });
  await last.scrollIntoViewIfNeeded();
  expect((await boxOf(last)).bottom).toBeLessThanOrEqual(cancel.y);
});

for (const count of [3, 30]) {
  test(`the search field stays where it is when ${String(count)} results get fewer`, async ({
    page,
  }) => {
    const dialog = await picker(page, count);
    await report(page, 'resize', { height: 500 });
    const field = dialog.getByRole('textbox');
    const before = await boxOf(field);

    await field.fill('Exercise 01');
    await expect(dialog.getByRole('listitem')).toHaveCount(1);
    expect(await boxOf(field)).toEqual(before);
    // "Create" is one more row than there were.
    await field.fill('Exercise');
    await expect(dialog.getByRole('listitem')).toHaveCount(count + 1);
    expect(await boxOf(field)).toEqual(before);
  });
}

test('zooming in moves nothing', async ({ page }) => {
  const dialog = await editExercise(page);
  const before = await boxOf(dialog);

  await report(page, 'resize', { height: 200, offsetTop: 100, scale: 2 });

  expect(await boxOf(dialog)).toEqual(before);
});

test('a keyboard that is there already counts when a pop-up opens', async ({ page }) => {
  await page.goto('/design');
  const height = Math.round(screenOf(page).height / 2);
  await report(page, 'resize', { height });
  await page.getByRole('button', { name: 'Delete workout' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  expect(Math.abs((await boxOf(dialog)).bottom - (height - GAP))).toBeLessThanOrEqual(1);
});

test('an explanation taller than the screen scrolls, also by key', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto('/settings');
  await page.getByRole('button', { name: 'About RIR and RPE' }).click();
  const dialog = page.getByRole('dialog');
  const box = await boxOf(dialog);
  expect(box.y).toBeGreaterThanOrEqual(GAP - 1);
  expect(box.bottom).toBeLessThanOrEqual(256 - GAP + 1);
  const close = dialog.getByRole('button', { name: 'Close' });
  await expect(close).toBeInViewport({ ratio: 1 });
  await expect(close).toBeFocused();
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  const source = dialog.getByText('Zourdos');
  await expect(source).not.toBeInViewport();
  await dialog.locator('[tabindex="0"]').focus();
  await page.keyboard.press('End');
  await expect(source).toBeInViewport();
});

test('what fits is nothing to scroll, so it takes no focus', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'About RIR and RPE' }).click();

  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').locator('[tabindex]')).toHaveCount(0);
});

test('a field in what scrolls is focused instead of it', async ({ page }) => {
  const dialog = await editExercise(page);
  await report(page, 'resize', { height: 170 });

  const scrolls = (el: Element) => el.scrollHeight > el.clientHeight;
  expect(await dialog.locator('> div').first().evaluate(scrolls)).toBe(true);
  await expect(dialog.locator('[tabindex]')).toHaveCount(0);
});

test('without exercises the picker shows no empty list', async ({ page }) => {
  const dialog = await picker(page, 0);
  const field = await boxOf(dialog.getByRole('textbox'));
  const said = await boxOf(dialog.getByRole('paragraph'));
  expect(said.y - field.bottom).toBeLessThanOrEqual(GAP);

  await dialog.getByRole('textbox').fill('Squat');
  await expect(dialog.getByRole('button', { name: /Squat/ })).toBeInViewport({ ratio: 1 });
});

test('in the installed app a tall one is not over the blurred zone, keyboard or not', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true });
  });
  // As tall as may be: in the middle it would be over the zone.
  await page.setViewportSize({ width: 402, height: 440 });
  const dialog = await picker(page);
  await page.addStyleTag({ content: 'dialog ul { max-height: none !important }' });

  const box = await boxOf(dialog);
  expect(Math.abs(box.y - 40)).toBeLessThanOrEqual(1);
  expect(Math.abs(box.bottom - (440 - GAP))).toBeLessThanOrEqual(1);
});

test('in the installed app a tall one stays clear of the blurred zone', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true });
  });
  await page.setViewportSize({ width: 402, height: 874 });
  const dialog = await picker(page);
  await expectCentred(page, dialog);

  await report(page, 'resize', { height: 420 });

  const box = await boxOf(dialog);
  expect(box.y).toBeGreaterThanOrEqual(40);
  expect(box.bottom).toBeLessThanOrEqual(420 - GAP + 1);
});
