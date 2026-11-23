import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../../../shared/api-error.ts';
import {
  routineExerciseSchema,
  routineListSchema,
  routineSchema,
} from '../../../shared/routines.ts';
import { createApp } from '../../app.ts';
import { exercises, routines } from '../../db/schema.ts';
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
  await db.delete(routines);
  await db.delete(exercises);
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
const plan = () => [{ id: randomUUID(), weightKg: null, reps: 8, rir: null }];

async function exercise(name = 'Bench press') {
  const id = randomUUID();
  await call('POST', '/exercises', { id, name });
  return id;
}

async function routine(name = 'Push') {
  const id = randomUUID();
  await call('POST', '/routines', { id, name });
  return id;
}

describe('/api/routines', () => {
  it('creates (201), accepts it again (200) and lists', async () => {
    const id = randomUUID();

    const created = await call('POST', '/routines', { id, name: '  Push day ' });
    const again = await call('POST', '/routines', { id, name: 'Push day' });

    expect([created.status, again.status]).toEqual([201, 200]);
    expect(routineSchema.parse(await created.json()).name).toBe('Push day');
    const list = await call('GET', '/routines');
    expect(list.status).toBe(200);
    expect(routineListSchema.parse(await list.json()).routines.map((r) => r.id)).toEqual([id]);
  });

  it('changes the name and the schedule', async () => {
    const id = await routine();

    const res = await call('PATCH', `/routines/${id}`, {
      name: 'Pull',
      schedule: { kind: 'weekdays', days: [4, 1] },
    });

    expect(res.status).toBe(200);
    expect(routineSchema.parse(await res.json())).toMatchObject({
      name: 'Pull',
      schedule: { kind: 'weekdays', days: [1, 4] },
    });
  });

  it('adds an exercise, changes its sets, orders and removes', async () => {
    const id = await routine();
    const [a, b] = [randomUUID(), randomUUID()];
    const exerciseId = await exercise();

    const first = await call('POST', `/routines/${id}/exercises`, {
      id: a,
      exerciseId,
      sets: plan(),
    });
    expect(first.status).toBe(201);
    await call('POST', `/routines/${id}/exercises`, { id: b, exerciseId, sets: plan() });

    const sets = [...plan(), ...plan()];
    const changed = await call('PATCH', `/routines/${id}/exercises/${a}`, { sets });
    expect(changed.status).toBe(200);
    expect(routineExerciseSchema.parse(await changed.json()).sets).toEqual(sets);

    const ordered = await call('PUT', `/routines/${id}/exercise-order`, { ids: [b, a] });
    expect(ordered.status).toBe(200);
    expect(routineSchema.parse(await ordered.json()).exercises.map((e) => e.id)).toEqual([b, a]);

    expect((await call('DELETE', `/routines/${id}/exercises/${a}`)).status).toBe(204);
    expect((await call('DELETE', `/routines/${id}`)).status).toBe(204);
    expect(routineListSchema.parse(await (await call('GET', '/routines')).json()).routines).toEqual(
      [],
    );
  });

  it('refuses invalid input with 400', async () => {
    const id = await routine();
    const exerciseId = await exercise();
    const responses = [
      await call('POST', '/routines', { id: randomUUID(), name: '  ' }),
      await call('POST', '/routines', { id: 'x', name: 'Push' }),
      await call('PATCH', `/routines/${id}`, {}),
      await call('PATCH', `/routines/${id}`, { schedule: { kind: 'weekdays', days: [] } }),
      await call('POST', `/routines/${id}/exercises`, { id: randomUUID(), exerciseId, sets: [] }),
      await call('PUT', `/routines/${id}/exercise-order`, { ids: [exerciseId, exerciseId] }),
    ];
    expect(responses.map((r) => r.status)).toEqual(responses.map(() => 400));
  });

  it('never re-creates a routine deleted elsewhere: its changes get 404', async () => {
    const id = await routine();
    const exerciseId = await exercise();
    const reId = randomUUID();
    await call('POST', `/routines/${id}/exercises`, { id: reId, exerciseId, sets: plan() });
    await call('DELETE', `/routines/${id}`);

    const responses = [
      await call('PATCH', `/routines/${id}`, { name: 'Back' }),
      await call('POST', `/routines/${id}/exercises`, {
        id: randomUUID(),
        exerciseId,
        sets: plan(),
      }),
      await call('PATCH', `/routines/${id}/exercises/${reId}`, { sets: plan() }),
      await call('DELETE', `/routines/${id}/exercises/${reId}`),
      await call('PUT', `/routines/${id}/exercise-order`, { ids: [reId] }),
      await call('DELETE', `/routines/${id}`),
    ];

    expect(responses.map((r) => r.status)).toEqual(responses.map(() => 404));
    expect(await Promise.all(responses.map(errorCode))).toEqual(responses.map(() => 'not_found'));
    expect(routineListSchema.parse(await (await call('GET', '/routines')).json()).routines).toEqual(
      [],
    );
  });

  it('keeps an exercise of a routine from being deleted', async () => {
    const id = await routine();
    const exerciseId = await exercise();
    await call('POST', `/routines/${id}/exercises`, { id: randomUUID(), exerciseId, sets: plan() });

    const res = await call('DELETE', `/exercises/${exerciseId}`);

    expect(res.status).toBe(409);
    expect(await errorCode(res)).toBe('exercise_in_use');
  });
});
