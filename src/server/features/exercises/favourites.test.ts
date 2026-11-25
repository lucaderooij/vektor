import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../../../shared/api-error.ts';
import { exerciseListSchema, MAX_FAVOURITES } from '../../../shared/exercises.ts';
import { OWNER_USER_ID } from '../../../shared/owner.ts';
import { createApp } from '../../app.ts';
import { exercises, favouriteExercises, users, workouts } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { ApiProblem } from '../../problem.ts';
import { createTestDb } from '../../test/db.ts';
import { addFavourite, removeFavourite } from './favourites.ts';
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

async function otherUser() {
  const id = randomUUID();
  await db.insert(users).values({ id });
  return id;
}

/** As many favourites as there may be. */
async function full(userId = owner) {
  const ids: string[] = [];
  for (let n = 0; n < MAX_FAVOURITES; n++) {
    const id = await exercise(`Lift ${String(n)}`, userId);
    await addFavourite(db, userId, id);
    ids.push(id);
  }
  return ids;
}

const favourites = async (userId = owner) =>
  (await listExercises(db, userId)).filter((e) => e.favourite).map((e) => e.name);

async function problemOf(promise: Promise<unknown>) {
  const error: unknown = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  return error instanceof ApiProblem ? [error.status, error.code] : error;
}

describe('favourites', () => {
  it('are three at most', () => {
    expect(MAX_FAVOURITES).toBe(3);
  });

  it('are said in the list of exercises', async () => {
    const id = await exercise('Squat');
    await exercise('Bench press');

    await addFavourite(db, owner, id);

    expect((await listExercises(db, owner)).map((e) => [e.name, e.favourite])).toEqual([
      ['Bench press', false],
      ['Squat', true],
    ]);
  });

  it('can be added and removed again and again (sync replays them)', async () => {
    const id = await exercise('Squat');
    await addFavourite(db, owner, id);
    await addFavourite(db, owner, id);
    expect(await favourites()).toEqual(['Squat']);
    expect(await db.select().from(favouriteExercises)).toHaveLength(1);

    await removeFavourite(db, owner, id);
    await removeFavourite(db, owner, id);
    expect(await favourites()).toEqual([]);
  });

  it('refuses a fourth, until one is removed', async () => {
    const [first] = await full();
    const fourth = await exercise('Fourth');

    expect(await problemOf(addFavourite(db, owner, fourth))).toEqual([409, 'too_many_favourites']);
    expect(await favourites()).not.toContain('Fourth');

    await removeFavourite(db, owner, first ?? '');
    await addFavourite(db, owner, fourth);
    expect(await favourites()).toContain('Fourth');
  });

  it('accepts one of the three again', async () => {
    const [first] = await full();

    expect(await problemOf(addFavourite(db, owner, first ?? ''))).toBeNull();
    expect(await favourites()).toHaveLength(MAX_FAVOURITES);
  });

  it('lets only one through when two come at once for the last place', async () => {
    const [first] = await full();
    await removeFavourite(db, owner, first ?? '');
    const ids = [await exercise('One'), await exercise('Two')];

    const results = await Promise.allSettled(ids.map((id) => addFavourite(db, owner, id)));

    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await favourites()).toHaveLength(MAX_FAVOURITES);
  });

  it("are the user's own, and so is their number", async () => {
    const other = await otherUser();
    await full(other);
    const id = await exercise('Squat');

    await addFavourite(db, owner, id);

    expect(await favourites()).toEqual(['Squat']);
    expect(await favourites(other)).toHaveLength(MAX_FAVOURITES);
    await removeFavourite(db, other, id);
    expect(await favourites()).toEqual(['Squat']);
  });

  it("aren't another user's of the same exercise", async () => {
    const id = await exercise('Squat');
    await db.insert(favouriteExercises).values({ userId: await otherUser(), exerciseId: id });

    expect((await listExercises(db, owner)).map((e) => [e.name, e.favourite])).toEqual([
      ['Squat', false],
    ]);
  });

  it("refuses an exercise that is unknown or another user's", async () => {
    const theirs = await exercise('Squat', await otherUser());

    expect(await problemOf(addFavourite(db, owner, randomUUID()))).toEqual([404, 'not_found']);
    expect(await problemOf(addFavourite(db, owner, theirs))).toEqual([404, 'not_found']);
    expect(await db.select().from(favouriteExercises)).toEqual([]);
  });

  it('goes with its exercise, which can be deleted, and leaves the others', async () => {
    const id = await exercise('Squat');
    const kept = await exercise('Bench press');
    await addFavourite(db, owner, id);
    await addFavourite(db, owner, kept);

    await deleteExercise(db, owner, id);

    expect(await favourites()).toEqual(['Bench press']);
    expect(await db.select().from(favouriteExercises)).toHaveLength(1);
  });

  it('goes with its user', async () => {
    const other = await otherUser();
    await full(other);

    await db.delete(users).where(sql`${users.id} = ${other}`);

    expect(await db.select().from(favouriteExercises)).toEqual([]);
  });
});

describe('/api/exercises/:id/favourite', () => {
  const call = (method: string, path: string) =>
    createApp({ db }).request(`/api/exercises${path}`, { method });
  const listed = async () =>
    exerciseListSchema
      .parse(await (await call('GET', '')).json())
      .exercises.map((e) => [e.name, e.favourite]);
  const codeOf = async (res: Response) => [
    res.status,
    apiErrorSchema.parse(await res.json()).error.code,
  ];

  it('is put (204) and deleted (204)', async () => {
    const id = await exercise('Squat');

    const put = await call('PUT', `/${id}/favourite`);
    expect([put.status, await put.text()]).toEqual([204, '']);
    expect(await listed()).toEqual([['Squat', true]]);

    const deleted = await call('DELETE', `/${id}/favourite`);
    expect([deleted.status, await deleted.text()]).toEqual([204, '']);
    expect(await listed()).toEqual([['Squat', false]]);
  });

  it('is gone already when the exercise is (204)', async () => {
    expect((await call('DELETE', `/${randomUUID()}/favourite`)).status).toBe(204);
  });

  it('answers 404, 409 and 400', async () => {
    await full();
    const fourth = await exercise('Fourth');

    expect(await codeOf(await call('PUT', `/${randomUUID()}/favourite`))).toEqual([
      404,
      'not_found',
    ]);
    expect(await codeOf(await call('PUT', `/${fourth}/favourite`))).toEqual([
      409,
      'too_many_favourites',
    ]);
    expect(await codeOf(await call('PUT', '/nope/favourite'))).toEqual([400, 'invalid_input']);
    expect(await codeOf(await call('DELETE', '/nope/favourite'))).toEqual([400, 'invalid_input']);
  });
});
