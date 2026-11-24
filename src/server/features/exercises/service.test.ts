import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OWNER_USER_ID } from '../../../shared/owner.ts';
import {
  exercises,
  routineExercises,
  routines,
  users,
  workoutExercises,
  workouts,
} from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { ApiProblem } from '../../problem.ts';
import { createTestDb } from '../../test/db.ts';
import { createExercise, deleteExercise, listExercises, renameExercise } from './service.ts';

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
  await db.delete(routines);
  await db.delete(exercises);
  await db.delete(users).where(sql`${users.id} <> ${OWNER_USER_ID}`);
});

async function otherUser() {
  const id = randomUUID();
  await db.insert(users).values({ id });
  return id;
}

async function expectProblem(promise: Promise<unknown>, code: string) {
  const error: unknown = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiProblem);
  expect((error as ApiProblem).code).toBe(code);
}

describe('createExercise', () => {
  it('creates an exercise with the client id and a trimmed name', async () => {
    const id = randomUUID();

    const result = await createExercise(db, owner, { id, name: '  Bench press  ' });

    expect(result.created).toBe(true);
    expect(result.exercise).toMatchObject({ id, name: 'Bench press' });
    expect(typeof result.exercise.createdAt).toBe('string');
  });

  it('returns the existing exercise, unchanged, when the same id is sent again', async () => {
    const id = randomUUID();
    await createExercise(db, owner, { id, name: 'Bench press' });

    const again = await createExercise(db, owner, { id, name: 'Something else' });

    expect(again.created).toBe(false);
    expect(again.exercise.name).toBe('Bench press');
  });

  it('answers the same exercise to a repeat that arrives while the first is being saved', async () => {
    const id = randomUUID();

    const answers = await Promise.all([
      createExercise(db, owner, { id, name: 'Bench press' }),
      createExercise(db, owner, { id, name: 'Bench press' }),
    ]);

    expect(answers.map((a) => a.exercise.id)).toEqual([id, id]);
    expect(answers.filter((a) => a.created)).toHaveLength(1);
    expect(await listExercises(db, owner)).toHaveLength(1);
  });

  it('still lets only one of two new exercises take a name at the same time', async () => {
    const results = await Promise.allSettled([
      createExercise(db, owner, { id: randomUUID(), name: 'Bench press' }),
      createExercise(db, owner, { id: randomUUID(), name: 'bench press' }),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const refused = results.find((r) => r.status === 'rejected');
    expect((refused?.reason as ApiProblem).code).toBe('name_taken');
  });

  it('refuses a name that is already used, ignoring case and spaces', async () => {
    await createExercise(db, owner, { id: randomUUID(), name: 'Bench press' });

    await expectProblem(
      createExercise(db, owner, { id: randomUUID(), name: ' bench PRESS ' }),
      'name_taken',
    );
  });

  it('allows a name another user already has', async () => {
    const other = await otherUser();
    await createExercise(db, other, { id: randomUUID(), name: 'Bench press' });

    const result = await createExercise(db, owner, { id: randomUUID(), name: 'Bench press' });

    expect(result.created).toBe(true);
  });

  it("refuses to reuse another user's id", async () => {
    const other = await otherUser();
    const id = randomUUID();
    await createExercise(db, other, { id, name: 'Squat' });

    await expectProblem(createExercise(db, owner, { id, name: 'Squat' }), 'id_conflict');
  });
});

describe('listExercises', () => {
  it("lists only the user's exercises, sorted by name ignoring case", async () => {
    const other = await otherUser();
    await createExercise(db, owner, { id: randomUUID(), name: 'squat' });
    await createExercise(db, owner, { id: randomUUID(), name: 'Bench press' });
    await createExercise(db, owner, { id: randomUUID(), name: 'deadlift' });
    await createExercise(db, other, { id: randomUUID(), name: 'Curl' });

    const names = (await listExercises(db, owner)).map((e) => e.name);

    expect(names).toEqual(['Bench press', 'deadlift', 'squat']);
  });
});

describe('renameExercise', () => {
  it('renames and trims', async () => {
    const id = randomUUID();
    await createExercise(db, owner, { id, name: 'Bench' });

    const renamed = await renameExercise(db, owner, id, '  Bench press ');

    expect(renamed.name).toBe('Bench press');
  });

  it('allows changing only the case of the same name', async () => {
    const id = randomUUID();
    await createExercise(db, owner, { id, name: 'bench press' });

    expect((await renameExercise(db, owner, id, 'Bench Press')).name).toBe('Bench Press');
  });

  it('refuses a name another exercise has', async () => {
    const id = randomUUID();
    await createExercise(db, owner, { id, name: 'Bench' });
    await createExercise(db, owner, { id: randomUUID(), name: 'Squat' });

    await expectProblem(renameExercise(db, owner, id, 'SQUAT'), 'name_taken');
  });

  it('answers not_found for an unknown id', async () => {
    await expectProblem(renameExercise(db, owner, randomUUID(), 'Squat'), 'not_found');
  });

  it("answers not_found for another user's exercise", async () => {
    const other = await otherUser();
    const id = randomUUID();
    await createExercise(db, other, { id, name: 'Squat' });

    await expectProblem(renameExercise(db, owner, id, 'Front squat'), 'not_found');
  });
});

describe('deleteExercise', () => {
  it('deletes an unused exercise', async () => {
    const id = randomUUID();
    await createExercise(db, owner, { id, name: 'Squat' });

    await deleteExercise(db, owner, id);

    expect(await listExercises(db, owner)).toEqual([]);
  });

  it('refuses to delete an exercise used in a workout', async () => {
    const id = randomUUID();
    await createExercise(db, owner, { id, name: 'Squat' });
    const workoutId = randomUUID();
    await db.insert(workouts).values({
      id: workoutId,
      userId: owner,
      startedAt: new Date(),
      timezone: 'Europe/Amsterdam',
    });
    await db
      .insert(workoutExercises)
      .values({ id: randomUUID(), userId: owner, workoutId, exerciseId: id, position: 0 });

    await expectProblem(deleteExercise(db, owner, id), 'exercise_in_use');
    expect(await listExercises(db, owner)).toHaveLength(1);
  });

  it('refuses to delete an exercise used in a routine', async () => {
    const id = randomUUID();
    await createExercise(db, owner, { id, name: 'Squat' });
    const routineId = randomUUID();
    await db.insert(routines).values({ id: routineId, userId: owner, name: 'Legs' });
    await db
      .insert(routineExercises)
      .values({ id: randomUUID(), userId: owner, routineId, exerciseId: id, position: 0 });

    await expectProblem(deleteExercise(db, owner, id), 'exercise_in_use');
    expect(await listExercises(db, owner)).toHaveLength(1);
  });

  it('answers not_found for an unknown id', async () => {
    await expectProblem(deleteExercise(db, owner, randomUUID()), 'not_found');
  });

  it("answers not_found for another user's exercise and leaves it alone", async () => {
    const other = await otherUser();
    const id = randomUUID();
    await createExercise(db, other, { id, name: 'Squat' });

    await expectProblem(deleteExercise(db, owner, id), 'not_found');
    expect(await listExercises(db, other)).toHaveLength(1);
  });
});
