import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OWNER_USER_ID } from '../../shared/owner.ts';
import { createTestDb } from '../test/db.ts';
import {
  exercises,
  plannedSets,
  routineExercises,
  routines,
  routineSets,
  sets,
  users,
  workoutExercises,
  workouts,
} from './schema.ts';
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
  await db.delete(routines);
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

describe('routines', () => {
  async function addRoutine(overrides: Partial<typeof routines.$inferInsert> = {}) {
    const id = randomUUID();
    await db.insert(routines).values({ id, userId, name: 'Push', ...overrides });
    return id;
  }

  async function addRoutineExercise(routineId: string, exerciseId: string, owner = userId) {
    const id = randomUUID();
    await db
      .insert(routineExercises)
      .values({ id, userId: owner, routineId, exerciseId, position: 0 });
    return id;
  }

  const plannedSet = (
    routineExerciseId: string,
    overrides: Partial<typeof routineSets.$inferInsert> = {},
  ) => ({
    id: randomUUID(),
    userId,
    routineExerciseId,
    position: 0,
    weightKg: null,
    reps: 8,
    rpe: null,
    ...overrides,
  });

  it.each([
    ['weekdays without days', { scheduleKind: 'weekdays' }],
    ['weekdays with no day', { scheduleKind: 'weekdays', scheduleWeekdays: [] }],
    ['a weekday out of range', { scheduleKind: 'weekdays', scheduleWeekdays: [1, 8] }],
    ['an interval without a start', { scheduleKind: 'interval', scheduleIntervalDays: 3 }],
    ['an interval without days', { scheduleKind: 'interval', scheduleStart: '2026-11-24' }],
    [
      'an interval of 0 days',
      { scheduleKind: 'interval', scheduleIntervalDays: 0, scheduleStart: '2026-11-24' },
    ],
    ['days without a kind', { scheduleWeekdays: [1] }],
    [
      'fields of two kinds',
      { scheduleKind: 'weekdays', scheduleWeekdays: [1], scheduleIntervalDays: 3 },
    ],
    ['an empty name', { name: '' }],
    ['a name of 81 characters', { name: 'a'.repeat(81) }],
  ] as const)('rejects %s', async (_label, overrides) => {
    await expect(addRoutine(overrides as Partial<typeof routines.$inferInsert>)).rejects.toThrow();
  });

  it('takes each kind of schedule', async () => {
    await addRoutine();
    await addRoutine({ scheduleKind: 'weekdays', scheduleWeekdays: [1, 4] });
    await addRoutine({
      scheduleKind: 'interval',
      scheduleIntervalDays: 3,
      scheduleStart: '2026-11-24',
    });

    expect(await db.select().from(routines)).toHaveLength(3);
  });

  it('rejects a routine exercise owned by a different user than its routine', async () => {
    const other = await addUser();
    const routineId = await addRoutine();
    const exerciseId = await addExercise();

    await expect(addRoutineExercise(routineId, exerciseId, other)).rejects.toThrow();
  });

  it.each([
    ['0 reps', { reps: 0 }],
    ['a negative weight', { weightKg: '-1' }],
    ['RPE not in half points', { rpe: '7.3' }],
  ])('rejects a planned set with %s', async (_label, overrides) => {
    const id = await addRoutineExercise(await addRoutine(), await addExercise());

    await expect(db.insert(routineSets).values(plannedSet(id, overrides))).rejects.toThrow();
  });

  it('deletes its exercises and planned sets with it, and keeps the exercise', async () => {
    const routineId = await addRoutine();
    const id = await addRoutineExercise(routineId, await addExercise());
    await db.insert(routineSets).values(plannedSet(id));

    await db.delete(routines).where(eq(routines.id, routineId));

    expect(await db.select().from(routineExercises)).toHaveLength(0);
    expect(await db.select().from(routineSets)).toHaveLength(0);
    expect(await db.select().from(exercises)).toHaveLength(1);
  });
});

describe('planned workouts', () => {
  async function addRoutine(owner = userId) {
    const id = randomUUID();
    await db.insert(routines).values({ id, userId: owner, name: 'Push day' });
    return id;
  }

  const startedFrom = (routineId: string | null, routineName: string | null) => ({
    id: randomUUID(),
    userId,
    startedAt: new Date('2026-11-24T08:00:00Z'),
    timezone: 'Europe/Amsterdam',
    routineId,
    routineName,
  });

  it('keeps the workout, its user and its name when the routine is deleted', async () => {
    const routineId = await addRoutine();
    await db.insert(workouts).values(startedFrom(routineId, 'Push day'));

    await db.delete(routines).where(eq(routines.id, routineId));

    expect(await db.select().from(workouts)).toMatchObject([
      { userId, routineId: null, routineName: 'Push day' },
    ]);
  });

  it("rejects another user's routine", async () => {
    const theirs = await addRoutine(await addUser());

    await expect(db.insert(workouts).values(startedFrom(theirs, 'Push day'))).rejects.toThrow();
  });

  it('rejects a routine without its name, and an empty or too long name', async () => {
    const routineId = await addRoutine();

    for (const name of [null, '', 'a'.repeat(81)]) {
      await expect(db.insert(workouts).values(startedFrom(routineId, name))).rejects.toThrow();
    }
  });

  function planned(workoutExerciseId: string, overrides = {}) {
    return { id: randomUUID(), userId, workoutExerciseId, position: 0, reps: 8, ...overrides };
  }

  it('leaves weight and effort open, and goes with the workout exercise', async () => {
    const { workoutExerciseId } = await finishedWorkoutWithExercise();
    await db.insert(plannedSets).values(planned(workoutExerciseId));
    expect(await db.select().from(plannedSets)).toMatchObject([{ weightKg: null, rpe: null }]);

    await db.delete(workoutExercises).where(eq(workoutExercises.id, workoutExerciseId));

    expect(await db.select().from(plannedSets)).toHaveLength(0);
  });

  it.each([
    ['0 reps', { reps: 0 }],
    ['a negative weight', { weightKg: '-1' }],
    ['RPE not in half points', { rpe: '7.3' }],
    ['a negative position', { position: -1 }],
  ])('rejects a planned set with %s', async (_label, overrides) => {
    const { workoutExerciseId } = await finishedWorkoutWithExercise();

    await expect(
      db.insert(plannedSets).values(planned(workoutExerciseId, overrides)),
    ).rejects.toThrow();
  });

  it('rejects a planned set owned by a different user than its workout exercise', async () => {
    const { workoutExerciseId } = await finishedWorkoutWithExercise();
    const other = await addUser();

    await expect(
      db.insert(plannedSets).values(planned(workoutExerciseId, { userId: other })),
    ).rejects.toThrow();
  });
});
