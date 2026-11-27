import AxeBuilder from '@axe-core/playwright';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

/* Helpers for the body profile's end-to-end tests (Future 11a). */

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

export const DEFAULTS = {
  weightUnit: 'kg',
  effortUnit: 'rir',
  theme: 'dark',
  language: 'en',
  sex: 'unstated',
  heightCm: null,
  birthDate: null,
  weightReminder: { on: false, days: 7 },
  bodyFatReminder: { on: false, days: 30 },
  weightReminderSkippedOn: null,
  bodyFatReminderSkippedOn: null,
  weightReminderMoment: 'open',
  bodyFatReminderMoment: 'open',
  weightReminderWeekday: null,
  bodyFatReminderWeekday: null,
};

export interface Entry {
  id: string;
  kind: 'weight' | 'bodyFat';
  measuredOn: string;
  value: number;
}

export async function entries(request: APIRequestContext): Promise<Entry[]> {
  return ((await (await request.get('/api/body-entries')).json()) as { entries: Entry[] }).entries;
}

export async function serverSettings(request: APIRequestContext) {
  return (await (await request.get('/api/settings')).json()) as typeof DEFAULTS;
}

export async function addEntry(request: APIRequestContext, entry: Omit<Entry, 'id'>) {
  const res = await request.post('/api/body-entries', {
    data: { id: crypto.randomUUID(), ...entry },
  });
  expect(res.ok()).toBe(true);
}

/**
 * Settings and entries are per user and the e2e database is shared: every test starts and ends on
 * the defaults, with no body entries and no workout in progress.
 */
export async function resetBody(request: APIRequestContext) {
  expect((await request.patch('/api/settings', { data: DEFAULTS })).ok()).toBe(true);
  for (const entry of await entries(request)) {
    await request.delete(`/api/body-entries/${entry.id}`);
  }
  const res = await request.get('/api/workouts/active');
  const { workout } = (await res.json()) as { workout: { id: string } | null };
  if (workout) await request.delete(`/api/workouts/${workout.id}`);
}

export async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

/** A day on this machine's clock, n days ago, as "YYYY-MM-DD". */
export function daysAgo(n: number): string {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return date.toLocaleDateString('en-CA');
}

export const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });

/** Opens the page's collapsed reminder row, and returns its On/Off choice. */
export async function openReminder(page: Page, name = 'Reminder') {
  const row = page.getByRole('button', { name: new RegExp(`^${name}`) });
  if ((await row.getAttribute('aria-expanded')) === 'false') await row.click();
  return page.getByRole('group', { name });
}
