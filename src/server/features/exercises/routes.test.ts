import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../../../shared/api-error.ts';
import { exerciseListSchema, exerciseSchema } from '../../../shared/exercises.ts';
import { createApp } from '../../app.ts';
import { exercises, workouts } from '../../db/schema.ts';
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
  await db.delete(workouts);
  await db.delete(exercises);
});

function call(method: string, path: string, body?: unknown) {
  return createApp({ db }).request(path, {
    method,
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
  });
}

async function errorCode(res: Response) {
  return apiErrorSchema.parse(await res.json()).error.code;
}

describe('/api/exercises', () => {
  it('creates (201), repeats idempotently (200) and lists', async () => {
    const id = randomUUID();

    const created = await call('POST', '/api/exercises', { id, name: 'Squat' });
    expect(created.status).toBe(201);
    expect(exerciseSchema.parse(await created.json())).toMatchObject({ id, name: 'Squat' });

    const repeated = await call('POST', '/api/exercises', { id, name: 'Squat' });
    expect(repeated.status).toBe(200);

    const list = await call('GET', '/api/exercises');
    expect(list.status).toBe(200);
    expect(exerciseListSchema.parse(await list.json()).exercises.map((e) => e.id)).toEqual([id]);
  });

  it('answers 409 name_taken for a duplicate name in other case', async () => {
    await call('POST', '/api/exercises', { id: randomUUID(), name: 'Squat' });

    const res = await call('POST', '/api/exercises', { id: randomUUID(), name: 'SQUAT' });

    expect(res.status).toBe(409);
    expect(await errorCode(res)).toBe('name_taken');
  });

  it.each([
    ['a blank name', { id: randomUUID(), name: '   ' }],
    ['an 81-character name', { id: randomUUID(), name: 'x'.repeat(81) }],
    ['a missing id', { name: 'Squat' }],
    ['a malformed id', { id: 'nope', name: 'Squat' }],
  ])('answers 400 invalid_input for %s', async (_label, body) => {
    const res = await call('POST', '/api/exercises', body);

    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe('invalid_input');
  });

  it('answers 400 invalid_input for a body that is not JSON', async () => {
    const res = await createApp({ db }).request('/api/exercises', {
      method: 'POST',
      body: 'not json',
      headers: { 'content-type': 'application/json' },
    });

    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe('invalid_input');
  });
});

describe('/api/exercises/:id', () => {
  it('renames (200) and deletes (204)', async () => {
    const id = randomUUID();
    await call('POST', '/api/exercises', { id, name: 'Bench' });

    const renamed = await call('PATCH', `/api/exercises/${id}`, { name: 'Bench press' });
    expect(renamed.status).toBe(200);
    expect(exerciseSchema.parse(await renamed.json()).name).toBe('Bench press');

    const deleted = await call('DELETE', `/api/exercises/${id}`);
    expect(deleted.status).toBe(204);
    expect(await deleted.text()).toBe('');
  });

  it('answers 404 not_found for an unknown exercise', async () => {
    const res = await call('PATCH', `/api/exercises/${randomUUID()}`, { name: 'X' });

    expect(res.status).toBe(404);
    expect(await errorCode(res)).toBe('not_found');
  });

  it('answers 400 invalid_input for a malformed id', async () => {
    const res = await call('DELETE', '/api/exercises/not-a-uuid');

    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe('invalid_input');
  });
});
