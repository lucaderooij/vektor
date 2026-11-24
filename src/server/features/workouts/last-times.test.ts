import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OWNER_USER_ID } from '../../../shared/owner.ts';
import { lastTimesSchema } from '../../../shared/workouts.ts';
import { createApp } from '../../app.ts';
import { exercises, users, workouts } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { createTestDb } from '../../test/db.ts';
import { createExercise } from '../exercises/service.ts';
import { listLastTimes } from './last-times.ts';
import {
  addSet,
  addWorkoutExercise,
  finishWorkout,
  orderWorkoutExercises,
  startWorkout,
} from './service.ts';

let db: Db;
let close: () => Promise<void>;
const owner = OWNER_USER_ID;
const OLDER = '2026-11-15T08:00:00.000Z';
const NEWER = '2026-11-20T08:00:00.000Z';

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

type SetRow = [weightKg: number, reps: number, rir: number | null];

/** A workout with the given exercises and sets; finished unless `open`. */
async function workout(
  startedAt: string,
  content: [exerciseId: string, sets: SetRow[]][],
  { userId = owner, open = false, id = randomUUID() } = {},
) {
  await startWorkout(db, userId, { id, startedAt, timezone: 'Europe/Amsterdam' });
  const workoutExerciseIds: string[] = [];
  for (const [exerciseId, rows] of content) {
    const weId = randomUUID();
    workoutExerciseIds.push(weId);
    await addWorkoutExercise(db, userId, id, { id: weId, exerciseId });
    for (const [weightKg, reps, rir] of rows) {
      await addSet(db, userId, weId, { id: randomUUID(), weightKg, reps, rir });
    }
  }
  if (!open) {
    const end = new Date(Date.parse(startedAt) + 3_600_000).toISOString();
    await finishWorkout(db, userId, id, end);
  }
  return { id, workoutExerciseIds };
}

describe('listLastTimes', () => {
  it('gives each exercise its sets from the newest completed workout with it', async () => {
    const bench = await exercise('Bench press');
    const row = await exercise('Row');
    const older = await workout(OLDER, [
      [bench, [[75, 8, 3]]],
      [row, [[60, 10, null]]],
    ]);
    const benchSets: SetRow[] = [
      [80, 8, 2],
      [82.5, 6, 0.5],
    ];
    const newer = await workout(NEWER, [[bench, benchSets]]);

    const lastTimes = await listLastTimes(db, owner);

    expect(lastTimes).toHaveLength(2);
    expect(lastTimes).toContainEqual({
      exerciseId: bench,
      workoutId: newer.id,
      startedAt: NEWER,
      timezone: 'Europe/Amsterdam',
      sets: [
        { weightKg: 80, reps: 8, rir: 2 },
        { weightKg: 82.5, reps: 6, rir: 0.5 },
      ],
    });
    expect(lastTimes).toContainEqual(
      expect.objectContaining({ exerciseId: row, workoutId: older.id }),
    );
  });

  it('leaves out the workout in progress', async () => {
    const bench = await exercise('Bench press');
    const done = await workout(OLDER, [[bench, [[75, 8, null]]]]);
    await workout(NEWER, [[bench, [[80, 8, null]]]], { open: true });

    expect((await listLastTimes(db, owner)).map((l) => l.workoutId)).toEqual([done.id]);
  });

  it('leaves out other users', async () => {
    const other = randomUUID();
    await db.insert(users).values({ id: other });
    const theirs = await exercise('Bench press', other);
    await workout(OLDER, [[theirs, [[75, 8, null]]]], { userId: other });

    expect(await listLastTimes(db, owner)).toEqual([]);
    expect(await listLastTimes(db, other)).toHaveLength(1);
  });

  it('skips a workout where the exercise has no sets', async () => {
    const bench = await exercise('Bench press');
    const row = await exercise('Row');
    const withSets = await workout(OLDER, [[bench, [[75, 8, null]]]]);
    await workout(NEWER, [
      [bench, []],
      [row, [[60, 10, null]]],
    ]);

    const last = (await listLastTimes(db, owner)).find((l) => l.exerciseId === bench);

    expect(last?.workoutId).toBe(withSets.id);
  });

  it('is not what was planned', async () => {
    const bench = await exercise('Bench press');
    const { id } = await workout(OLDER, [[bench, [[75, 8, null]]]], { open: true });
    await addWorkoutExercise(db, owner, id, {
      id: randomUUID(),
      exerciseId: bench,
      plannedSets: [{ id: randomUUID(), weightKg: 100, reps: 5, rir: 0 }],
    });
    await finishWorkout(db, owner, id, NEWER);

    expect((await listLastTimes(db, owner))[0]?.sets).toEqual([
      { weightKg: 75, reps: 8, rir: null },
    ]);
  });

  it('joins the sets in workout order when the exercise appears twice', async () => {
    const bench = await exercise('Bench press');
    const heavy: SetRow[] = [
      [80, 8, null],
      [80, 7, null],
    ];
    const { id, workoutExerciseIds } = await workout(OLDER, [
      [bench, heavy],
      [bench, [[60, 12, null]]],
    ]);
    // Reordered, so the order isn't the one they were added in.
    await orderWorkoutExercises(db, owner, id, [...workoutExerciseIds].reverse());

    const [last] = await listLastTimes(db, owner);

    expect(last?.sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [60, 12],
      [80, 8],
      [80, 7],
    ]);
  });

  it('takes the highest id when two workouts started at the same time', async () => {
    const bench = await exercise('Bench press');
    const high = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
    const low = '00000000-0000-4000-8000-0000000000aa';
    await workout(OLDER, [[bench, [[80, 8, null]]]], { id: high });
    await workout(OLDER, [[bench, [[70, 8, null]]]], { id: low });

    expect((await listLastTimes(db, owner)).map((l) => l.workoutId)).toEqual([high]);
  });

  it('is empty without completed workouts', async () => {
    expect(await listLastTimes(db, owner)).toEqual([]);
  });
});

describe('GET /api/workouts/last-times', () => {
  it('answers in the shared shape', async () => {
    const bench = await exercise('Bench press');
    await workout(OLDER, [[bench, [[75, 8, 3]]]]);

    const res = await createApp({ db }).request('/api/workouts/last-times');

    expect(res.status).toBe(200);
    const { lastTimes } = lastTimesSchema.parse(await res.json());
    expect(lastTimes.map((l) => l.exerciseId)).toEqual([bench]);
  });
});
