import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { announceOnline } from './online.ts';

const unique = (base: string) => `${base} ${randomUUID().slice(0, 8)}`;

interface Detail {
  endedAt: string | null;
  exercises: { name: string; sets: { reps: number }[] }[];
}

// One workout can be in progress; start every test from a clean slate.
test.beforeEach(async ({ request }) => {
  const res = await request.get('/api/workouts/active');
  const { workout } = (await res.json()) as { workout: { id: string } | null };
  if (workout) await request.delete(`/api/workouts/${workout.id}`);
});

async function createExercise(request: APIRequestContext, name: string) {
  const res = await request.post('/api/exercises', { data: { id: randomUUID(), name } });
  expect(res.ok()).toBe(true);
}

/** Loads the exercise list and the (empty) active workout, so both are on the device. */
async function loadData(page: Page, exercise: string) {
  await page.goto('/exercises');
  await expect(page.getByRole('button', { name: exercise })).toBeVisible();
  await page.getByRole('link', { name: 'Workouts' }).first().click();
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeEnabled();
}

async function pickExercise(page: Page, name: string, create = false) {
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  await picker.getByRole('textbox', { name: 'Search or create' }).fill(name);
  await picker
    .getByRole('button', { name: create ? `Create “${name}”` : name, exact: true })
    .click();
  await expect(picker).toBeHidden();
}

async function finishAndFindId(page: Page, summary: RegExp): Promise<string> {
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page).toHaveURL(/\/workouts$/);
  const row = page.getByRole('link', { name: summary }).first();
  await expect(row).toBeVisible();
  const href = await row.getAttribute('href');
  const id = href?.split('/').at(-1);
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  return id ?? '';
}

/** Waits until the saved query cache on the device holds a query with this first key. */
async function waitForSavedCache(page: Page, key: string) {
  await expect
    .poll(() =>
      page.evaluate(
        (wanted) =>
          new Promise<boolean>((resolve) => {
            const open = indexedDB.open('vektor');
            open.onsuccess = () => {
              const get = open.result.transaction('kv').objectStore('kv').get('query-cache');
              get.onsuccess = () => {
                const saved = get.result as
                  { state: { queries: { queryKey: unknown[] }[] } } | undefined;
                resolve(!!saved?.state.queries.some((q) => q.queryKey[0] === wanted));
                open.result.close();
              };
            };
            open.onerror = () => {
              resolve(false);
            };
          }),
        key,
      ),
    )
    .toBe(true);
}

/** Waits until the server has the workout, finished, with the given sets per exercise. */
async function expectOnServer(request: APIRequestContext, id: string, expected: Detail) {
  await expect
    .poll(
      async () => {
        const res = await request.get(`/api/workouts/${id}`);
        if (!res.ok()) return null;
        const detail = (await res.json()) as Detail;
        return {
          finished: detail.endedAt !== null,
          exercises: detail.exercises.map((e) => ({
            name: e.name,
            reps: e.sets.map((s) => s.reps),
          })),
        };
      },
      { timeout: 40_000, intervals: [500, 1000, 2000] },
    )
    .toEqual({
      finished: true,
      exercises: expected.exercises.map((e) => ({ name: e.name, reps: e.sets.map((s) => s.reps) })),
    });
}

test("logs a whole workout while the server can't be reached, then syncs", async ({
  page,
  context,
  request,
  browserName,
}, testInfo) => {
  test.setTimeout(90_000);
  const bench = unique('Bench press');
  const created = unique('Ring row');
  await createExercise(request, bench);
  // One route from the start, switched below: Playwright's WebKit ignores routes added after
  // the first load once the page reloads.
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  await loadData(page, bench);

  // The PC is off: every API call fails, but the page itself still loads.
  serverDown = true;

  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page).toHaveURL(/\/workout$/);
  await pickExercise(page, bench);
  await page.getByRole('button', { name: 'Log set 1' }).click();
  await page.getByRole('button', { name: 'Log set 2' }).click();
  await expect(page.getByRole('button', { name: /^Set 2[^0-9]/ })).toBeVisible();

  await pickExercise(page, created, true);
  await page.getByRole('button', { name: 'Log set 1' }).click();
  await page.getByRole('button', { name: /^Set 1[^0-9]/ }).click();
  const edit = page.getByRole('dialog', { name: 'Edit set 1' });
  await edit.getByRole('button', { name: 'Increase reps' }).click();
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: /^Set 1.*× 9/ })).toBeVisible();
  await expect(page.getByText('8 changes waiting to sync.')).toBeVisible();

  // Closing and reopening the app keeps every unsynced change. (A new tab rather than a
  // reload: Playwright's WebKit stops intercepting requests after a reload here.)
  await page.close();
  const app = await context.newPage();
  await app.goto('/workout');
  await expect(app.getByRole('button', { name: /^Set 1.*× 9/ })).toBeVisible();
  await expect(app.getByText(/2 sets · top/)).toBeVisible();
  // Playwright's WebKit lets requests through once a new page loads after aborted ones, so
  // there the changes may sync now; Chromium shows they are still waiting.
  if (browserName !== 'webkit') {
    // The notice waits for the health check to give up (it retries first).
    await expect(app.getByText('8 changes waiting to sync.')).toBeVisible({ timeout: 15_000 });
  }

  const id = await finishAndFindId(app, /2 exercises · 3 sets/);

  // The PC is back. On Android nothing tells the app: it finds out by its own retry.
  serverDown = false;
  if (testInfo.project.name !== 'android') await announceOnline(app);
  await expectOnServer(request, id, {
    endedAt: 'set',
    exercises: [
      { name: bench, sets: [{ reps: 8 }, { reps: 8 }] },
      { name: created, sets: [{ reps: 9 }] },
    ],
  });
  await expect(app.getByText(/waiting to sync/)).toBeHidden({ timeout: 20_000 });
  const exercises: unknown = await (await request.get('/api/exercises')).json();
  expect(JSON.stringify(exercises)).toContain(created);
});

test('a workout started online stays visible when reopened while the server is down', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(90_000);
  const row = unique('Barbell row');
  await createExercise(request, row);
  let serverDown = false;
  await context.route('**/api/**', (route) =>
    serverDown ? route.abort('connectionrefused') : route.continue(),
  );
  await loadData(page, row);

  // Started and first set logged with the server up: these sync straight away.
  await page.getByRole('button', { name: 'Start workout' }).click();
  await pickExercise(page, row);
  await page.getByRole('button', { name: 'Log set 1' }).click();
  await expect(page.getByRole('button', { name: /^Set 1[^0-9]/ })).toBeVisible();
  await expect(page.getByText(/waiting to sync|Syncing/)).toBeHidden({ timeout: 20_000 });

  // The PC goes away; a refetch fails before the next set.
  serverDown = true;
  await page.getByRole('link', { name: 'Workouts' }).first().click();
  await page.getByRole('button', { name: 'Resume workout' }).click();
  await expect(page.getByText("Can't reach Vektor.")).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Log set 2' }).click();
  await expect(page.getByRole('button', { name: /^Set 2[^0-9]/ })).toBeVisible();
  await page.waitForTimeout(1500); // the saved cache is written within a second

  await page.close();
  const app = await context.newPage();
  await app.goto('/workout');
  await expect(app.getByRole('heading', { level: 2, name: row })).toBeVisible();
  await expect(app.getByRole('button', { name: /^Set 1[^0-9]/ })).toBeVisible();
  await expect(app.getByRole('button', { name: /^Set 2[^0-9]/ })).toBeVisible();
});

/** How many changes the device still keeps. */
const keptChanges = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('vektor');
        open.onerror = () => {
          reject(new Error('IndexedDB could not be opened'));
        };
        open.onsuccess = () => {
          const count = open.result.transaction('ops').objectStore('ops').count();
          count.onsuccess = () => {
            resolve(count.result);
            open.result.close();
          };
        };
      }),
  );

/** As if the app was closed before it saved what the server sent. */
const forgetSavedCache = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('vektor');
        open.onerror = () => {
          reject(new Error('IndexedDB could not be opened'));
        };
        open.onsuccess = () => {
          const tx = open.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').delete('query-cache');
          tx.oncomplete = () => {
            resolve();
            open.result.close();
          };
        };
      }),
  );

test("a workout that just synced stays on the screen until the server's copy is there", async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60_000);
  // 'none': no answer arrives. 'held': the workout in progress isn't answered until released.
  let reads: 'none' | 'held' | 'all' = 'none';
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await context.route('**/api/**', async (route) => {
    const active = route.request().url().endsWith('/api/workouts/active');
    if (route.request().method() === 'GET') {
      // The device never had the server's copy of the workout in progress.
      if (reads === 'none' && active) return route.abort('connectionrefused');
      if (reads === 'held' && active) await released;
    }
    return route.continue();
  });
  const finish = (on: Page) => on.getByRole('button', { name: 'Finish workout' });

  await page.goto('/workouts');
  await page.getByRole('button', { name: 'Start workout' }).click({ timeout: 15_000 });
  await expect(finish(page)).toBeVisible();
  await expect
    .poll(async () => {
      const res = await request.get('/api/workouts/active');
      return ((await res.json()) as { workout: unknown }).workout !== null;
    })
    .toBe(true);

  reads = 'held';
  // A new tab rather than a reload (Playwright's WebKit). Reloaded within a second, the app had no
  // time to save what the server sent, only the change itself.
  await page.close();
  const app = await context.newPage();
  await app.goto('/api/health');
  await forgetSavedCache(app);
  expect(await keptChanges(app)).toBeGreaterThan(0);
  await app.goto('/workout');
  await expect(finish(app)).toBeVisible();
  await app.waitForTimeout(1500);
  await expect(finish(app)).toBeVisible({ timeout: 1 });

  reads = 'all';
  release();
  await expect.poll(() => keptChanges(app), { timeout: 20_000 }).toBe(0);
  await expect(finish(app)).toBeVisible();
});

test('changes the server refuses are kept until discarding them is confirmed', async ({
  page,
  context,
  request,
}) => {
  const press = unique('Overhead press');
  await createExercise(request, press);
  let refuseSets = false;
  await context.route('**/api/**', (route) =>
    refuseSets && route.request().method() === 'POST' && route.request().url().endsWith('/sets')
      ? route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { code: 'not_found', message: 'Workout exercise not found.' },
          }),
        })
      : route.continue(),
  );
  await loadData(page, press);
  await page.getByRole('button', { name: 'Start workout' }).click();
  await pickExercise(page, press);

  refuseSets = true;
  await page.getByRole('button', { name: 'Log set 1' }).click();
  const notice = page.getByText("1 change couldn't be saved.");
  await expect(notice).toBeVisible({ timeout: 20_000 });

  const dismiss = page
    .getByRole('alert')
    .filter({ hasText: "couldn't be saved" })
    .getByRole('button', { name: 'Dismiss' });
  await dismiss.click();
  const confirm = page.getByRole('dialog', { name: 'Discard the unsaved change?' });
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(notice).toBeVisible();

  await dismiss.click();
  await confirm.getByRole('button', { name: 'Discard' }).click();
  await expect(notice).toBeHidden();
});

test.describe('device offline', () => {
  // Playwright's WebKit does not run service workers; the iPhone is checked by hand.
  test.skip(({ browserName }) => browserName === 'webkit', 'Service workers need Chromium here');

  test('syncs changes made with the device offline', async ({ page, context, request }) => {
    test.setTimeout(90_000);
    const squat = unique('Squat');
    await createExercise(request, squat);
    await loadData(page, squat);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // The page must be controlled by the service worker before going offline.
    await page.reload();
    await expect(page.getByRole('button', { name: 'Start workout' })).toBeEnabled();
    await waitForSavedCache(page, 'exercises');

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText("You're offline.")).toBeVisible();

    await page.getByRole('button', { name: 'Start workout' }).click();
    await pickExercise(page, squat);
    await page.getByRole('button', { name: 'Log set 1' }).click();
    const id = await finishAndFindId(page, /1 exercise · 1 set/);
    await expect(page.getByText(/changes? waiting to sync/)).toBeVisible();

    await context.setOffline(false);
    await expectOnServer(request, id, {
      endedAt: 'set',
      exercises: [{ name: squat, sets: [{ reps: 8 }] }],
    });
  });
});
