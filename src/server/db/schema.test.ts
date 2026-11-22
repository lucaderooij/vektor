import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OWNER_USER_ID } from '../../shared/owner.ts';
import { createTestDb } from '../test/db.ts';
import { exercises, sets, users, workoutExercises, workouts } from './schema.ts';
import type { Db } from './types.ts';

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
  await db.delete(users).where(sql`${users.id} <> ${OWNER_USER_ID}`);
});

const userId = OWNER_USER_ID;

async function addUser() {
  const id = randomUUID();
  await db.insert(users).values({ id });
  return id;
}

async function addExercise(name = 'Bench press', owner = userId) {
  const id = randomUUID();
  await db.insert(exercises).values({ id, userId: owner, name });
  return id;
}

async function addWorkout(owner = userId, endedAt: Date | null = null) {
  const id = randomUUID();
  await db.insert(workouts).values({
    id,
    userId: owner,
    startedAt: new Date('2026-11-22T08:00:00Z'),
    endedAt,
    timezone: 'Europe/Amsterdam',
  });
  return id;
}

async function addWorkoutExercise(workoutId: string, exerciseId: string, owner = userId) {
  const id = randomUUID();
  await db
    .insert(workoutExercises)
    .values({ id, userId: owner, workoutId, exerciseId, position: 0 });
  return id;
}

function setRow(workoutExerciseId: string, overrides: Partial<typeof sets.$inferInsert> = {}) {
  return {
    id: randomUUID(),
    userId,
    workoutExerciseId,
    position: 0,
    weightKg: '60.00',
    reps: 8,
    rpe: null,
    ...overrides,
  };
}

async function finishedWorkoutWithExercise() {
  const workoutId = await addWorkout(userId, new Date('2026-11-22T09:00:00Z'));
  const exerciseId = await addExercise();
  const workoutExerciseId = await addWorkoutExercise(workoutId, exerciseId);
  return { workoutId, exerciseId, workoutExerciseId };
}

describe('owner user', () => {
  it('is created by the migrations', async () => {
    const rows = await db.select().from(users).where(eq(users.id, OWNER_USER_ID));

    expect(rows).toHaveLength(1);
    expect(rows[0]?.updatedAt).toBeInstanceOf(Date);
  });
});

describe('exercises', () => {
  it('rejects a name that differs only in case for the same user', async () => {
    await addExercise('Bench Press');

    await expect(addExercise('bench press')).rejects.toThrow();
  });

  it('allows the same name for different users', async () => {
    const other = await addUser();
    await addExercise('Bench press');

    await expect(addExercise('Bench press', other)).resolves.toBeTypeOf('string');
  });

  it('accepts 80 characters and rejects 81 or an empty name', async () => {
    await expect(addExercise('a'.repeat(80))).resolves.toBeTypeOf('string');
    await expect(addExercise('b'.repeat(81))).rejects.toThrow();
    await expect(addExercise('')).rejects.toThrow();
  });

  it('cannot be deleted while a workout uses it', async () => {
    const { exerciseId } = await finishedWorkoutWithExercise();

    await expect(db.delete(exercises).where(eq(exercises.id, exerciseId))).rejects.toThrow();
  });
});

describe('workouts', () => {
  it('allows only one in-progress workout per user', async () => {
    await addWorkout();

    await expect(addWorkout()).rejects.toThrow();
  });

  it('allows an in-progress workout for each user and any number of finished ones', async () => {
    const other = await addUser();
    await addWorkout();
    await addWorkout(other);
    await addWorkout(userId, new Date('2026-11-22T09:00:00Z'));

    await expect(addWorkout(userId, new Date('2026-11-22T10:00:00Z'))).resolves.toBeTypeOf(
      'string',
    );
  });

  it('rejects ending before starting', async () => {
    await expect(addWorkout(userId, new Date('2026-11-22T07:59:59Z'))).rejects.toThrow();
  });

  it('deletes its exercises and sets with it', async () => {
    const { workoutId, workoutExerciseId } = await finishedWorkoutWithExercise();
    await db.insert(sets).values(setRow(workoutExerciseId));

    await db.delete(workouts).where(eq(workouts.id, workoutId));

    expect(await db.select().from(workoutExercises)).toHaveLength(0);
    expect(await db.select().from(sets)).toHaveLength(0);
  });
});

describe('ownership', () => {
  it('rejects a workout exercise owned by a different user than its workout', async () => {
    const other = await addUser();
    const workoutId = await addWorkout();
    const exerciseId = await addExercise();

    await expect(addWorkoutExercise(workoutId, exerciseId, other)).rejects.toThrow();
  });

  it('rejects a set owned by a different user than its workout exercise', async () => {
    const other = await addUser();
    const { workoutExerciseId } = await finishedWorkoutWithExercise();

    await expect(
      db.insert(sets).values(setRow(workoutExerciseId, { userId: other })),
    ).rejects.toThrow();
  });
});

describe('sets', () => {
  it.each([
    ['negative weight', { weightKg: '-1.00' }],
    ['negative reps', { reps: -1 }],
    ['RPE above 10', { rpe: '10.5' }],
    ['RPE below 1', { rpe: '0.5' }],
    ['RPE not in half points', { rpe: '7.3' }],
  ])('rejects %s', async (_label, overrides) => {
    const { workoutExerciseId } = await finishedWorkoutWithExercise();

    await expect(db.insert(sets).values(setRow(workoutExerciseId, overrides))).rejects.toThrow();
  });

  it('stores bodyweight sets, 1.25 kg steps and half-point RPE', async () => {
    const { workoutExerciseId } = await finishedWorkoutWithExercise();

    await db
      .insert(sets)
      .values([
        setRow(workoutExerciseId, { weightKg: '0.00', rpe: '8.5' }),
        setRow(workoutExerciseId, { position: 1, weightKg: '61.25', rpe: '10.0' }),
      ]);

    const rows = await db.select().from(sets).orderBy(sets.position);
    expect(rows.map((r) => [r.weightKg, r.rpe])).toEqual([
      ['0.0000', '8.5'],
      ['61.2500', '10.0'],
    ]);
  });
});
