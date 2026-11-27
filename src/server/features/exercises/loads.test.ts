import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../../../shared/api-error.ts';
import { exerciseListSchema } from '../../../shared/exercises.ts';
import { WEIGHTS, type ExerciseLoad } from '../../../shared/load.ts';
import { OWNER_USER_ID } from '../../../shared/owner.ts';
import { createApp } from '../../app.ts';
import { exerciseLoads, exercises, users, workouts } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { ApiProblem } from '../../problem.ts';
import { createTestDb } from '../../test/db.ts';
import { setLoad } from './loads.ts';
import { createExercise, deleteExercise, listExercises } from './service.ts';

let db: Db;
let close: () => Promise<void>;
const owner = OWNER_USER_ID;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});

afterAll(async () => {
  await close();
});

beforeEach(async () => {
  await db.delete(workouts);
  await db.delete(exercises);
  await db.delete(users).where(sql`${users.id} <> ${OWNER_USER_ID}`);
});

async function exercise(name: string, userId = owner) {
  const id = randomUUID();
  await createExercise(db, userId, { id, name });
  return id;
}

const studyPushUp: ExerciseLoad = {
  kind: 'bodyweight',
  sharePct: 64,
  origin: 'study',
  studyRow: 'pushUp',
};
const measured: ExerciseLoad = {
  kind: 'bodyweight',
  sharePct: 61,
  origin: 'measured',
  studyRow: 'pushUp',
};

const loads = async (userId = owner) =>
  (await listExercises(db, userId)).map((e) => [e.name, e.load]);

async function problemOf(promise: Promise<unknown>) {
  const error: unknown = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  return error instanceof ApiProblem ? [error.status, error.code] : error;
}

describe('setLoad', () => {
  it('lists every exercise as Weights until one is set', async () => {
    await exercise('Squat');
    expect(await loads()).toEqual([['Squat', WEIGHTS]]);
  });

  it('saves a Bodyweight share and replaces it, idempotently', async () => {
    const id = await exercise('Push-up');

    await setLoad(db, owner, id, studyPushUp);
    await setLoad(db, owner, id, studyPushUp);
    expect(await loads()).toEqual([['Push-up', studyPushUp]]);

    await setLoad(db, owner, id, measured);
    expect(await loads()).toEqual([['Push-up', measured]]);
  });

  it('removes the row when set back to Weights', async () => {
    const id = await exercise('Push-up');
    await setLoad(db, owner, id, studyPushUp);

    await setLoad(db, owner, id, WEIGHTS);

    expect(await loads()).toEqual([['Push-up', WEIGHTS]]);
    expect(await db.select().from(exerciseLoads)).toEqual([]);
  });

  it("is per user: another user's exercise or a missing one is not found", async () => {
    const other = randomUUID();
    await db.insert(users).values({ id: other });
    const theirs = await exercise('Dip', other);

    expect(await problemOf(setLoad(db, owner, theirs, studyPushUp))).toEqual([404, 'not_found']);
    expect(await problemOf(setLoad(db, owner, randomUUID(), studyPushUp))).toEqual([
      404,
      'not_found',
    ]);
  });

  it('goes with its exercise when that is deleted', async () => {
    const id = await exercise('Push-up');
    await setLoad(db, owner, id, studyPushUp);

    await deleteExercise(db, owner, id);

    expect(await db.select().from(exerciseLoads)).toEqual([]);
  });

  it('is refused by the database outside 1–100 %', async () => {
    const id = await exercise('Push-up');
    const row = { userId: owner, exerciseId: id, origin: 'typed' as const, studyRow: null };

    await expect(db.insert(exerciseLoads).values({ ...row, sharePct: 0 })).rejects.toThrow();
    await expect(db.insert(exerciseLoads).values({ ...row, sharePct: 101 })).rejects.toThrow();
  });
});

describe('/api/exercises/:id/load', () => {
  const put = (id: string, body: unknown) =>
    createApp({ db }).request(`/api/exercises/${id}/load`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  it('is put (204) and listed', async () => {
    const id = await exercise('Push-up');

    const res = await put(id, studyPushUp);

    expect([res.status, await res.text()]).toEqual([204, '']);
    const list = exerciseListSchema.parse(
      await (await createApp({ db }).request('/api/exercises')).json(),
    );
    expect(list.exercises.map((e) => e.load)).toEqual([studyPushUp]);
  });

  it('answers 404 for a missing exercise and 400 for a share out of range', async () => {
    const id = await exercise('Push-up');
    const codeOf = async (res: Response) => [
      res.status,
      apiErrorSchema.parse(await res.json()).error.code,
    ];

    expect(await codeOf(await put(randomUUID(), studyPushUp))).toEqual([404, 'not_found']);
    expect((await put(id, { ...studyPushUp, sharePct: 0 })).status).toBe(400);
    expect((await put(id, { kind: 'weights', sharePct: 64 })).status).toBe(400);
  });
});
