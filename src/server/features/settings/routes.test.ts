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
      weightUnit: 'lb',
      effortUnit: 'rir',
      theme: 'light',
      language: 'nl',
      timezone: null,
      totalsPeriod: 'all',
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
