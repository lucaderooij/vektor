import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../../../shared/api-error.ts';
import { OWNER_USER_ID } from '../../../shared/owner.ts';
import { DEFAULT_SETTINGS, settingsSchema } from '../../../shared/settings.ts';
import { createApp } from '../../app.ts';
import { userSettings } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { createTestDb } from '../../test/db.ts';

let db: Db;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});

afterAll(async () => {
  await close();
});

beforeEach(async () => {
  await db.delete(userSettings);
});

function call(method: string, path: string, body?: unknown) {
  return createApp({ db }).request(path, {
    method,
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
  });
}

async function settings(res: Response) {
  return settingsSchema.parse(await res.json());
}

describe('/api/settings', () => {
  it('answers the defaults before anything is saved', async () => {
    const res = await call('GET', '/api/settings');
    expect(res.status).toBe(200);
    expect(await settings(res)).toEqual(DEFAULT_SETTINGS);
  });

  it('saves a change and merges later ones', async () => {
    const first = await call('PATCH', '/api/settings', { weightUnit: 'lb' });
    expect(first.status).toBe(200);
    expect(await settings(first)).toEqual({ ...DEFAULT_SETTINGS, weightUnit: 'lb' });

    await call('PATCH', '/api/settings', { theme: 'light', language: 'nl' });

    expect(await settings(await call('GET', '/api/settings'))).toEqual({
      ...DEFAULT_SETTINGS,
      weightUnit: 'lb',
      theme: 'light',
      language: 'nl',
    });
  });

  it('saves the timezone and keeps it through other changes', async () => {
    const res = await call('PATCH', '/api/settings', { timezone: 'Asia/Tokyo' });
    expect(res.status).toBe(200);
    expect((await settings(res)).timezone).toBe('Asia/Tokyo');

    await call('PATCH', '/api/settings', { theme: 'light' });
    await call('PATCH', '/api/settings', { timezone: 'America/New_York' });

    expect(await settings(await call('GET', '/api/settings'))).toEqual({
      ...DEFAULT_SETTINGS,
      theme: 'light',
      timezone: 'America/New_York',
    });
  });

  it('saves the period of the totals and keeps it through other changes', async () => {
    const res = await call('PATCH', '/api/settings', { totalsPeriod: 'days30' });
    expect(res.status).toBe(200);
    expect(await settings(res)).toEqual({ ...DEFAULT_SETTINGS, totalsPeriod: 'days30' });

    await call('PATCH', '/api/settings', { theme: 'light' });

    expect(await settings(await call('GET', '/api/settings'))).toEqual({
      ...DEFAULT_SETTINGS,
      theme: 'light',
      totalsPeriod: 'days30',
    });
  });

  it('can be repeated (sync replays it)', async () => {
    await call('PATCH', '/api/settings', { effortUnit: 'rpe' });
    const again = await call('PATCH', '/api/settings', { effortUnit: 'rpe' });
    expect(await settings(again)).toEqual({ ...DEFAULT_SETTINGS, effortUnit: 'rpe' });
    expect(await db.select().from(userSettings)).toHaveLength(1);
  });

  it.each([
    ['an empty change', {}],
    ['an unknown setting', { colour: 'pink' }],
    ['an unknown value', { theme: 'pink' }],
    ['a known and an unknown setting', { theme: 'light', extra: 1 }],
    ['an unknown period', { totalsPeriod: 'week' }],
    ['an unknown timezone', { timezone: 'Mars/Olympus' }],
    ['an offset instead of a timezone', { timezone: '+01:00' }],
    ['clearing the timezone', { timezone: null }],
  ])('refuses %s', async (_label, body) => {
    const res = await call('PATCH', '/api/settings', body);
    expect(res.status).toBe(400);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe('invalid_input');
  });

  it('the database refuses an unknown value too', async () => {
    await expect(
      db.execute(`insert into user_settings (user_id, theme) values ('${OWNER_USER_ID}', 'pink')`),
    ).rejects.toThrow();
    await expect(
      db.execute(`insert into user_settings (user_id, timezone) values ('${OWNER_USER_ID}', '')`),
    ).rejects.toThrow();
  });
});

describe('/api/settings: the body profile', () => {
  it('saves every field and reads it back', async () => {
    const patch = {
      sex: 'female',
      heightCm: 180.34,
      birthDate: '1995-03-04',
      weightReminder: { on: true, days: 7 },
      bodyFatReminder: { on: true, days: 30 },
      weightReminderSkippedOn: '2026-11-24',
      bodyFatReminderSkippedOn: '2026-11-20',
      weightReminderMoment: 'workoutEnd',
      bodyFatReminderMoment: 'morning',
      weightReminderWeekday: 1,
      bodyFatReminderWeekday: 7,
    } as const;
    expect((await call('PATCH', '/api/settings', patch)).status).toBe(200);
    expect(await settings(await call('GET', '/api/settings'))).toEqual({
      ...DEFAULT_SETTINGS,
      ...patch,
    });
  });

  it('refuses a moment or weekday the database would not hold', async () => {
    await expect(
      db.execute(
        `insert into user_settings (user_id, weight_reminder_moment) values ('${OWNER_USER_ID}', 'noon')`,
      ),
    ).rejects.toThrow();
    await expect(
      db.execute(
        `insert into user_settings (user_id, body_fat_reminder_weekday) values ('${OWNER_USER_ID}', 0)`,
      ),
    ).rejects.toThrow();
  });

  it('clears height and birth date with null, and keeps them in other changes', async () => {
    await call('PATCH', '/api/settings', { heightCm: 182, birthDate: '1995-03-04' });
    await call('PATCH', '/api/settings', { theme: 'light' });
    expect(await settings(await call('GET', '/api/settings'))).toMatchObject({
      heightCm: 182,
      birthDate: '1995-03-04',
    });

    await call('PATCH', '/api/settings', { heightCm: null, birthDate: null });
    expect(await settings(await call('GET', '/api/settings'))).toMatchObject({
      heightCm: null,
      birthDate: null,
    });
  });

  it('is empty for settings saved before it existed', async () => {
    await db.insert(userSettings).values({ userId: OWNER_USER_ID, weightUnit: 'lb' });
    expect(await settings(await call('GET', '/api/settings'))).toEqual({
      ...DEFAULT_SETTINGS,
      weightUnit: 'lb',
    });
  });
});
