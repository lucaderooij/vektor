import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

// A notice never moves anything on the page, and never takes a tap that began before it was there.

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoAxeViolations(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

async function post(request: APIRequestContext, path: string, data: object) {
  const res = await request.post(path, { data });
  expect(res.ok(), `${path}: ${res.status()}`).toBe(true);
}

/** A workout in progress with exercises of three sets each; the last one is open. */
async function startWorkout(request: APIRequestContext, exercises = 1, minutesAgo = 0) {
  const active = (await (await request.get('/api/workouts/active')).json()) as {
    workout: { id: string } | null;
  };
  if (active.workout) await request.delete(`/api/workouts/${active.workout.id}`);

  const workout = randomUUID();
  await post(request, '/api/workouts', {
    id: workout,
    startedAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    timezone: 'UTC',
  });
  for (let i = 0; i < exercises; i++) {
    const exercise = randomUUID();
    const workoutExercise = randomUUID();
    await post(request, '/api/exercises', { id: exercise, name: `Lift ${exercise.slice(0, 8)}` });
    await post(request, `/api/workouts/${workout}/exercises`, {
      id: workoutExercise,
      exerciseId: exercise,
    });
    for (let set = 0; set < 3; set++) {
      await post(request, `/api/workout-exercises/${workoutExercise}/sets`, {
        id: randomUUID(),
        weightKg: 50,
        reps: 8,
        rir: 2,
      });
    }
  }
  return workout;
}

/** As in the installed app: without the install hint, which is a notice of its own. */
async function withoutInstallHint(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('vektor.iosInstallHint.dismissed', '1');
  });
}

/** The server refuses new sets while `refuse` is on. */
async function refusableSets(page: Page) {
  const state = { refuse: false };
  await page.route('**/api/**', (route) =>
    state.refuse && route.request().method() === 'POST' && route.request().url().endsWith('/sets')
      ? route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'not_found', message: 'Not found.' } }),
        })
      : route.continue(),
  );
  return state;
}

const header = (page: Page) => page.locator('main header');
const statusLabel = (page: Page) => header(page).getByRole('button');
const bar = (page: Page) => page.locator('.notices');
const firstSet = (page: Page) => page.getByRole('button', { name: /^Set 1[^0-9]/ });

async function openSettled(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

async function openWorkout(page: Page) {
  await openSettled(page, '/workout');
  await expect(firstSet(page)).toBeVisible();
}

async function box(page: Page, selector: string) {
  const found = await page.locator(selector).first().boundingBox();
  if (!found) throw new Error(`No layout for ${selector}`);
  return found;
}

/** Where everything on the page is: the texts and controls of the screen itself. */
const layout = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main h1, main h2, main .label, main ul button')]
      .filter((el) => !el.closest('.notices, .connection'))
      .map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return { what: el.textContent, x, y, width, height };
      }),
  );

test.describe('connection status', () => {
  test('appears and goes away in the title row without moving anything', async ({
    page,
    context,
    request,
  }) => {
    await startWorkout(request);
    await withoutInstallHint(page);
    await openWorkout(page);
    const before = await layout(page);

    await context.setOffline(true);
    await expect(statusLabel(page)).toBeVisible();
    expect(await layout(page)).toEqual(before);

    await context.setOffline(false);
    await expect(statusLabel(page)).toBeHidden({ timeout: 10_000 });
    expect(await layout(page)).toEqual(before);
  });

  test('a tap in progress when it appears still lands', async ({ page, context, request }) => {
    await startWorkout(request);
    await withoutInstallHint(page);
    await openWorkout(page);
    const cell = await firstSet(page).boundingBox();
    if (!cell) throw new Error('No layout');

    await page.mouse.move(cell.x + cell.width / 2, cell.y + 8);
    await page.mouse.down();
    await context.setOffline(true);
    await expect(page.getByText("You're offline.")).toBeVisible();
    await page.mouse.up();

    await expect(page.getByRole('dialog', { name: 'Edit set 1' })).toBeVisible();
  });

  test('explains itself when tapped, and closes when the connection is back', async ({
    page,
    context,
  }) => {
    await withoutInstallHint(page);
    await openSettled(page, '/settings');
    await context.setOffline(true);
    const label = statusLabel(page);
    await expect(label).toHaveText('Offline');

    const target = await label.boundingBox();
    expect(target?.height).toBeGreaterThanOrEqual(44);
    expect(target?.width).toBeGreaterThanOrEqual(44);
    await expectNoAxeViolations(page);

    await label.click();
    const dialog = page.getByRole('dialog', { name: "You're offline." });
    await expect(dialog).toContainText("sync when you're back online");
    // Set as a dialog, not in the title row's small capitals.
    await expect(dialog).toHaveCSS('text-transform', 'none');
    await expect(dialog.getByRole('heading')).toHaveCSS('font-size', '18px');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
    await expect(label).toBeFocused();

    await label.click();
    await expect(dialog).toBeVisible();
    await context.setOffline(false);
    await expect(dialog).toBeHidden();
  });

  test('counts the changes that wait', async ({ page, context, request }) => {
    await startWorkout(request);
    await withoutInstallHint(page);
    await openWorkout(page);
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Log set 4' }).click();

    const label = statusLabel(page);
    await expect(label).toHaveAccessibleName('Offline · 1 change waiting to sync.');
    await expect(label.getByText('· 1', { exact: true })).toBeVisible();
    await label.click();
    await expect(page.getByRole('dialog', { name: "You're offline." })).toContainText(
      '1 change waiting to sync.',
    );
  });

  test("says when Vektor can't be reached", async ({ page }) => {
    await withoutInstallHint(page);
    await page.route('**/api/health', (route) => route.abort('connectionrefused'));
    await openSettled(page, '/history');

    await expect(statusLabel(page)).toHaveText('Unreachable');
    await statusLabel(page).click();
    await expect(page.getByRole('dialog', { name: "Can't reach Vektor." })).toContainText(
      'may be off or asleep',
    );
  });

  test('stays, with its explanation, while the app checks again in vain', async ({ page }) => {
    let checks = 0;
    await withoutInstallHint(page);
    await page.route('**/api/health', async (route) => {
      checks += 1;
      await route.abort('connectionrefused');
    });
    await openSettled(page, '/history');
    await statusLabel(page).click();
    const dialog = page.getByRole('dialog', { name: "Can't reach Vektor." });
    await expect(dialog).toBeVisible();
    // Every frame: is the label there?
    await page.evaluate(() => {
      Object.assign(window, { gone: 0 });
      const look = () => {
        if (!document.querySelector('main header button')) {
          (window as unknown as { gone: number }).gone += 1;
        }
        requestAnimationFrame(look);
      };
      look();
    });

    // Looking at the app again makes it check, unless a check is still running: keep looking.
    const before = checks;
    await expect
      .poll(async () => {
        await page.evaluate(() => {
          document.dispatchEvent(new Event('visibilitychange'));
          window.dispatchEvent(new Event('visibilitychange'));
        });
        return checks;
      })
      .toBeGreaterThanOrEqual(before + 2);
    await page.waitForTimeout(300);

    expect(await page.evaluate(() => (window as unknown as { gone: number }).gone)).toBe(0);
    await expect(dialog).toBeVisible();
  });

  test("a PC that doesn't answer is unreachable, not syncing", async ({
    page,
    request,
  }, testInfo) => {
    test.skip(testInfo.project.name === 'desktop', 'Takes long; the phones cover both engines');
    test.setTimeout(90_000);
    expect((await request.patch('/api/settings', { data: { theme: 'dark' } })).ok()).toBe(true);
    await withoutInstallHint(page);
    let silent = false;
    await page.route('**/api/**', async (route) => {
      // Asleep: nothing comes back, not even a refusal.
      if (!silent) await route.continue();
    });
    await openSettled(page, '/settings');
    silent = true;

    // A change that waits, and a check (as when the app is looked at again).
    await page.getByRole('group', { name: 'Theme' }).getByText('Light', { exact: true }).click();
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('visibilitychange'));
    });

    await expect(statusLabel(page)).toHaveAccessibleName(/^Unreachable · 1 change/, {
      timeout: 30_000,
    });
  });

  for (const language of ['en', 'nl']) {
    test(`fits next to a long title on a narrow screen (${language})`, async ({
      page,
      context,
      request,
    }) => {
      const id = await startWorkout(request, 1, 100);
      const finished = await request.patch(`/api/workouts/${id}`, {
        data: { endedAt: new Date().toISOString() },
      });
      expect(finished.ok()).toBe(true);
      expect((await request.patch('/api/settings', { data: { language } })).ok()).toBe(true);
      try {
        await page.setViewportSize({ width: 320, height: 640 });
        await withoutInstallHint(page);
        await openSettled(page, `/workouts/${id}`);
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        await expect(header(page)).toContainText('40 min');
        const before = await layout(page);

        await context.setOffline(true);
        const label = statusLabel(page);
        await expect(label).toBeVisible();
        expect(await layout(page)).toEqual(before);

        // The icon is whole and clear of the title, and nothing sticks out of the screen.
        const icon = await label.locator('svg').boundingBox();
        expect(icon?.width).toBeGreaterThanOrEqual(14);
        const titleEnd = await page.locator('main h1').evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect().right;
        });
        expect(icon?.x).toBeGreaterThanOrEqual(titleEnd);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      } finally {
        await request.patch('/api/settings', { data: { language: 'en' } });
      }
    });
  }
});

test.describe('the bar at the bottom', () => {
  test.beforeEach(async ({ page }) => {
    await withoutInstallHint(page);
  });

  /** Logs a set in the open workout that the server refuses, and waits for the notice. */
  async function refuseASet(page: Page, sets: { refuse: boolean }) {
    sets.refuse = true;
    await page.getByRole('button', { name: 'Log set 4' }).click();
    const notice = bar(page).locator('.notice', { hasText: "couldn't be saved" });
    await expect(notice).toBeVisible({ timeout: 20_000 });
    return notice;
  }

  test('a refused change shows above the tab bar without moving anything', async ({
    page,
    request,
    isMobile,
  }) => {
    await startWorkout(request);
    const sets = await refusableSets(page);
    const places = async () => [await box(page, 'main h1'), await firstSet(page).boundingBox()];
    await openWorkout(page);
    const before = await places();

    await refuseASet(page, sets);

    expect(await places()).toEqual(before);
    const shown = await box(page, '.notices');
    const end = isMobile ? (await box(page, 'nav')).y : (page.viewportSize()?.height ?? 0);
    expect(Math.abs(shown.y + shown.height - end)).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);
  });

  test('a notice lets taps through for its first half second, then takes them', async ({
    page,
    request,
  }) => {
    await startWorkout(request);
    // When the notice appears, and every frame: does a tap in the middle of it reach it? Measured
    // from its appearance, not from the first frame after it, which a busy machine delays.
    await page.addInitScript(() => {
      const frames: { at: number; taken: boolean }[] = [];
      const appeared: number[] = [];
      Object.assign(window, { frames, appeared });
      new MutationObserver(() => {
        if (appeared.length === 0 && document.querySelector('.notice')) {
          appeared.push(performance.now());
        }
      }).observe(document, { childList: true, subtree: true });
      const look = () => {
        const notice = document.querySelector('.notice');
        if (notice) {
          const { left, top, width, height } = notice.getBoundingClientRect();
          const hit = document.elementFromPoint(left + width / 2, top + height / 2);
          frames.push({ at: performance.now(), taken: notice.contains(hit) });
        }
        requestAnimationFrame(look);
      };
      look();
    });
    const sets = await refusableSets(page);
    await openWorkout(page);
    await refuseASet(page, sets);

    const through = () =>
      page.evaluate(() => {
        const { frames, appeared } = window as unknown as {
          frames: { at: number; taken: boolean }[];
          appeared: number[];
        };
        const [first] = appeared;
        const taken = frames.find((f) => f.taken);
        return first !== undefined && taken ? taken.at - first : -1;
      });
    await expect.poll(through).toBeGreaterThanOrEqual(400);
  });

  test('the end of the page can be scrolled clear of it', async ({ page, request }) => {
    await startWorkout(request, 4);
    const sets = await refusableSets(page);
    await openWorkout(page);
    await refuseASet(page, sets);

    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });

    const last = await page.getByRole('button', { name: 'Discard workout' }).boundingBox();
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(
      (await box(page, '.notices')).y,
    );
  });

  test('keyboard focus is scrolled clear of it', async ({ page, request }) => {
    await startWorkout(request, 4);
    const sets = await refusableSets(page);
    await openWorkout(page);
    await refuseASet(page, sets);
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 600 });
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });

    const finish = page.getByRole('button', { name: 'Finish workout' });
    await finish.focus();

    const focused = await finish.boundingBox();
    expect((focused?.y ?? 0) + (focused?.height ?? 0)).toBeLessThanOrEqual(
      (await box(page, '.notices')).y,
    );
  });

  test('a newer notice goes on top; the one already there stays in place', async ({
    page,
    request,
  }) => {
    await startWorkout(request);
    // This device can't store anything: a notice from the start.
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('No storage', 'InvalidStateError');
      };
    });
    const sets = await refusableSets(page);
    await openWorkout(page);
    const storage = bar(page).locator('.notice', { hasText: "can't store changes" });
    await expect(storage).toBeVisible();
    const before = await storage.boundingBox();

    const refused = await refuseASet(page, sets);

    expect(await storage.boundingBox()).toEqual(before);
    const newer = await refused.boundingBox();
    expect((newer?.y ?? 0) + (newer?.height ?? 0)).toBeLessThanOrEqual((before?.y ?? 0) + 1);
  });
});
