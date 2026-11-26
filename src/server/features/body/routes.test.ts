import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../../../shared/api-error.ts';
import { bodyEntriesSchema, bodyEntrySchema } from '../../../shared/body.ts';
import { OWNER_USER_ID } from '../../../shared/owner.ts';
import { createApp } from '../../app.ts';
import { bodyEntries, users } from '../../db/schema.ts';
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
  await db.delete(bodyEntries);
  await db.delete(users).where(sql`${users.id} <> ${OWNER_USER_ID}`);
});

function call(method: string, path: string, body?: unknown) {
  return createApp({ db }).request(`/api${path}`, {
    method,
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
  });
}

const errorCode = async (res: Response) => apiErrorSchema.parse(await res.json()).error.code;

const weighIn = (measuredOn: string, value = 80.4, id = randomUUID()) => ({
  id,
  kind: 'weight',
  measuredOn,
  value,
});

async function list() {
  return bodyEntriesSchema.parse(await (await call('GET', '/body-entries')).json()).entries;
}

describe('/api/body-entries', () => {
  it('creates (201), accepts it again (200) and lists oldest first', async () => {
    const later = weighIn('2026-11-26', 80.4);
    const created = await call('POST', '/body-entries', later);
    const again = await call('POST', '/body-entries', later);
    await call('POST', '/body-entries', weighIn('2026-11-19', 80.9));

    expect(created.status).toBe(201);
    expect(again.status).toBe(200);
    expect(bodyEntrySchema.parse(await created.json())).toMatchObject(later);
    expect((await list()).map((e) => [e.measuredOn, e.value])).toEqual([
      ['2026-11-19', 80.9],
      ['2026-11-26', 80.4],
    ]);
  });

  it('keeps 4 decimals of a weight', async () => {
    await call('POST', '/body-entries', weighIn('2026-11-26', 80.3739));
    expect((await list())[0]?.value).toBe(80.3739);
  });

  it('refuses a second entry of a kind on a day, not one of the other kind', async () => {
    await call('POST', '/body-entries', weighIn('2026-11-26'));
    const second = await call('POST', '/body-entries', weighIn('2026-11-26', 81));
    const bodyFat = await call('POST', '/body-entries', {
      id: randomUUID(),
      kind: 'bodyFat',
      measuredOn: '2026-11-26',
      value: 18.5,
    });

    expect(second.status).toBe(409);
    expect(await errorCode(second)).toBe('body_entry_exists');
    expect(bodyFat.status).toBe(201);
    expect(await list()).toHaveLength(2);
  });

  it('changes the value and the date, but not onto a taken day', async () => {
    const entry = weighIn('2026-11-19');
    await call('POST', '/body-entries', entry);
    await call('POST', '/body-entries', weighIn('2026-11-26'));

    const changed = await call('PATCH', `/body-entries/${entry.id}`, {
      value: 79.8,
      measuredOn: '2026-11-18',
    });
    expect(changed.status).toBe(200);
    expect(bodyEntrySchema.parse(await changed.json())).toMatchObject({
      value: 79.8,
      measuredOn: '2026-11-18',
    });

    const taken = await call('PATCH', `/body-entries/${entry.id}`, { measuredOn: '2026-11-26' });
    expect(taken.status).toBe(409);
    expect(await errorCode(taken)).toBe('body_entry_exists');
  });

  it("refuses a value out of its kind's range", async () => {
    const id = randomUUID();
    await call('POST', '/body-entries', {
      id,
      kind: 'bodyFat',
      measuredOn: '2026-11-26',
      value: 18,
    });
    expect((await call('PATCH', `/body-entries/${id}`, { value: 80 })).status).toBe(400);
    expect((await call('POST', '/body-entries', weighIn('2026-11-20', 19))).status).toBe(400);
  });

  it('deletes (204); changing or deleting one that is gone is refused and creates nothing', async () => {
    const entry = weighIn('2026-11-26');
    await call('POST', '/body-entries', entry);
    expect((await call('DELETE', `/body-entries/${entry.id}`)).status).toBe(204);

    const patch = await call('PATCH', `/body-entries/${entry.id}`, { value: 81 });
    const del = await call('DELETE', `/body-entries/${entry.id}`);
    expect([patch.status, del.status]).toEqual([404, 404]);
    expect(await errorCode(patch)).toBe('not_found');
    expect(await list()).toEqual([]);
  });

  it("leaves another user's entries alone", async () => {
    const other = randomUUID();
    await db.insert(users).values({ id: other });
    const id = randomUUID();
    await db.insert(bodyEntries).values({
      id,
      userId: other,
      kind: 'weight',
      measuredOn: '2026-11-26',
      value: '70',
    });

    expect(await list()).toEqual([]);
    expect((await call('PATCH', `/body-entries/${id}`, { value: 81 })).status).toBe(404);
    expect((await call('DELETE', `/body-entries/${id}`)).status).toBe(404);
    const reused = await call('POST', '/body-entries', weighIn('2026-11-26', 80, id));
    expect(reused.status).toBe(409);
    expect(await errorCode(reused)).toBe('id_conflict');
  });
});
