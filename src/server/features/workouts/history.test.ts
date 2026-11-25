import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../../../shared/api-error.ts';
import { OWNER_USER_ID } from '../../../shared/owner.ts';
import {
  recentWorkoutsSchema,
  workoutHistoryPageSchema,
  workoutRowsSchema,
} from '../../../shared/workouts.ts';
import { createApp } from '../../app.ts';
import { exercises, users, workouts } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { createTestDb } from '../../test/db.ts';
import { createExercise } from '../exercises/service.ts';
import { createRoutine, deleteRoutine, updateRoutine } from '../routines/service.ts';
import { listCompletedSince, listCompletedWorkouts, listWorkoutRows } from './history.ts';
import {
  addSet,
  addWorkoutExercise,
  finishWorkout,
  removeWorkoutExercise,
  startWorkout,
} from './service.ts';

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

/** A finished workout started at `start` with the given sets per exercise. */
async function completed(start: string, setsPerExercise: number[] = [1], userId = owner) {
  const id = randomUUID();
  await startWorkout(db, userId, { id, startedAt: start, timezone: 'Europe/Amsterdam' });
  for (const count of setsPerExercise) {
    const exerciseId = randomUUID();
    await createExercise(db, userId, { id: exerciseId, name: `Lift ${exerciseId}` });
    const weId = randomUUID();
    await addWorkoutExercise(db, userId, id, { id: weId, exerciseId });
    for (let i = 0; i < count; i++) {
      await addSet(db, userId, weId, { id: randomUUID(), weightKg: 50, reps: 5, rir: null });
    }
  }
  await finishWorkout(db, userId, id, new Date(Date.parse(start) + 3_600_000).toISOString());
  return id;
}

describe('listCompletedWorkouts', () => {
  it('lists completed workouts newest first with exercise and set counts', async () => {
    const older = await completed('2026-11-20T08:00:00.000Z', [3]);
    const newer = await completed('2026-11-21T08:00:00.000Z', [2, 1]);

    const page = await listCompletedWorkouts(db, owner, null);

    expect(page.workouts.map((w) => [w.id, w.exerciseCount, w.setCount])).toEqual([
      [newer, 2, 3],
      [older, 1, 3],
    ]);
    expect(page.nextCursor).toBeNull();
  });

  it('counts only the exercises that have sets', async () => {
    await completed('2026-11-20T08:00:00.000Z', [2, 0, 1]);

    const page = await listCompletedWorkouts(db, owner, null);

    expect(page.workouts.map((w) => [w.exerciseCount, w.setCount])).toEqual([[2, 3]]);
  });

  it('names the routine a workout was started from', async () => {
    await completed('2026-11-20T08:00:00.000Z');
    const id = randomUUID();
    const exerciseId = randomUUID();
    const weId = randomUUID();
    await createExercise(db, owner, { id: exerciseId, name: 'Lift' });
    await startWorkout(db, owner, {
      id,
      startedAt: '2026-11-21T08:00:00.000Z',
      timezone: 'Europe/Amsterdam',
      routine: { id: randomUUID(), name: 'Push day' },
    });
    await addWorkoutExercise(db, owner, id, { id: weId, exerciseId });
    await addSet(db, owner, weId, { id: randomUUID(), weightKg: 50, reps: 5, rir: null });
    await finishWorkout(db, owner, id, '2026-11-21T09:00:00.000Z');

    const page = await listCompletedWorkouts(db, owner, null);

    expect(page.workouts.map((w) => w.routineName)).toEqual(['Push day', null]);
  });

  it('leaves out the workout in progress and other users', async () => {
    const done = await completed('2026-11-20T08:00:00.000Z');
    await completed(
      '2026-11-20T09:00:00.000Z',
      [1],
      await (async () => {
        const id = randomUUID();
        await db.insert(users).values({ id });
        return id;
      })(),
    );
    await startWorkout(db, owner, {
      id: randomUUID(),
      startedAt: '2026-11-22T08:00:00.000Z',
      timezone: 'Europe/Amsterdam',
    });

    const page = await listCompletedWorkouts(db, owner, null);

    expect(page.workouts.map((w) => w.id)).toEqual([done]);
  });

  it('pages with a cursor, breaking ties on the start time by id', async () => {
    const same = '2026-11-20T08:00:00.000Z';
    const ids = [
      await completed(same),
      await completed(same),
      await completed('2026-11-19T08:00:00.000Z'),
    ];

    const first = await listCompletedWorkouts(db, owner, null, 2);
    const second = await listCompletedWorkouts(db, owner, first.nextCursor, 2);

    expect(first.workouts).toHaveLength(2);
    expect(first.nextCursor).not.toBeNull();
    expect(second.workouts).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
    const seen = [...first.workouts, ...second.workouts].map((w) => w.id);
    expect(new Set(seen).size).toBe(3);
    expect(seen.sort()).toEqual([...ids].sort());
    expect(second.workouts[0]?.startedAt).toBe('2026-11-19T08:00:00.000Z');
  });
});

describe('GET /api/workouts?status=completed', () => {
  const call = (path: string) => createApp({ db }).request(`/api${path}`);

  it('answers a page in the shared shape', async () => {
    await completed('2026-11-20T08:00:00.000Z', [2]);

    const res = await call('/workouts?status=completed');

    expect(res.status).toBe(200);
    expect(workoutHistoryPageSchema.parse(await res.json()).workouts[0]?.setCount).toBe(2);
  });

  it.each(['/workouts?status=completed&cursor=garbage', '/workouts?status=active'])(
    'answers 400 invalid_input for %s',
    async (path) => {
      const res = await call(path);

      expect(res.status).toBe(400);
      expect(apiErrorSchema.parse(await res.json()).error.code).toBe('invalid_input');
    },
  );
});

describe('listCompletedSince', () => {
  const since = (from: string) => listCompletedSince(db, owner, new Date(from));

  it('lists the completed workouts from that moment on, oldest first', async () => {
    const later = await completed('2026-11-24T08:00:00.000Z');
    const exactly = await completed('2026-11-23T08:00:00.000Z');
    await completed('2026-11-23T07:59:59.999Z');

    const list = await since('2026-11-23T08:00:00.000Z');

    expect(list.map((w) => w.id)).toEqual([exactly, later]);
    expect(list.map((w) => w.endedAt)).toEqual([
      '2026-11-23T09:00:00.000Z',
      '2026-11-24T09:00:00.000Z',
    ]);
  });

  it('gives each workout its own exercises, sets and planned sets, in order', async () => {
    await completed('2026-11-23T08:00:00.000Z', [2, 0]);
    const id = randomUUID();
    const exerciseId = randomUUID();
    const weId = randomUUID();
    const plannedSets = [
      { id: randomUUID(), weightKg: 60, reps: 8, rir: 2 },
      { id: randomUUID(), weightKg: null, reps: 6, rir: null },
    ];
    await createExercise(db, owner, { id: exerciseId, name: 'Bench press' });
    await startWorkout(db, owner, {
      id,
      startedAt: '2026-11-24T08:00:00.000Z',
      timezone: 'Asia/Tokyo',
      routine: { id: randomUUID(), name: 'Push day' },
    });
    await addWorkoutExercise(db, owner, id, { id: weId, exerciseId, plannedSets });
    await addSet(db, owner, weId, { id: randomUUID(), weightKg: 62.5, reps: 7, rir: 1 });
    await finishWorkout(db, owner, id, '2026-11-24T09:00:00.000Z');

    const [first, second] = await since('2026-11-20T00:00:00.000Z');

    expect(first?.exercises.map((e) => e.sets.length)).toEqual([2, 0]);
    expect(second).toMatchObject({
      id,
      timezone: 'Asia/Tokyo',
      routine: { id: null, name: 'Push day' },
      exercises: [
        { name: 'Bench press', sets: [{ weightKg: 62.5, reps: 7, rir: 1 }], plannedSets },
      ],
    });
  });

  it('leaves out the workout in progress and other users', async () => {
    const other = randomUUID();
    await db.insert(users).values({ id: other });
    await completed('2026-11-23T08:00:00.000Z', [1], other);
    await startWorkout(db, owner, {
      id: randomUUID(),
      startedAt: '2026-11-24T08:00:00.000Z',
      timezone: 'Europe/Amsterdam',
    });

    expect(await since('2026-11-20T00:00:00.000Z')).toEqual([]);
  });
});

describe('GET /api/workouts/recent', () => {
  const call = (query: string) => createApp({ db }).request(`/api/workouts/recent${query}`);

  it('answers the workouts since a moment, also one given with an offset', async () => {
    const id = await completed('2026-11-23T08:00:00.000Z', [2]);
    await completed('2026-11-22T08:00:00.000Z');

    const res = await call(`?from=${encodeURIComponent('2026-11-23T09:00:00+01:00')}`);

    expect(res.status).toBe(200);
    const { workouts: list } = recentWorkoutsSchema.parse(await res.json());
    expect(list.map((w) => w.id)).toEqual([id]);
  });

  it.each(['', '?from=monday', '?from=2026-11-23'])('answers 400 for "%s"', async (query) => {
    const res = await call(query);

    expect(res.status).toBe(400);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe('invalid_input');
  });
});

type SetRow = [weightKg: number, reps: number];

/** A finished workout with these sets per exercise. */
async function lifted(start: string, setsPerExercise: SetRow[][]) {
  const id = randomUUID();
  const weIds: string[] = [];
  const exerciseIds: string[] = [];
  await startWorkout(db, owner, { id, startedAt: start, timezone: 'Asia/Tokyo' });
  for (const rows of setsPerExercise) {
    const exerciseId = randomUUID();
    const weId = randomUUID();
    weIds.push(weId);
    exerciseIds.push(exerciseId);
    await createExercise(db, owner, { id: exerciseId, name: `Lift ${exerciseId}` });
    await addWorkoutExercise(db, owner, id, { id: weId, exerciseId });
    for (const [weightKg, reps] of rows) {
      await addSet(db, owner, weId, { id: randomUUID(), weightKg, reps, rir: null });
    }
  }
  await finishWorkout(db, owner, id, new Date(Date.parse(start) + 3_000_000).toISOString());
  return { id, weIds, exerciseIds };
}

describe('listWorkoutRows', () => {
  it('gives every completed workout its times, counts, exercises and volume, oldest first', async () => {
    const later = await lifted('2026-11-24T08:00:00.000Z', [[[20.4117, 10]]]);
    const earlier = await lifted('2025-01-02T08:00:00.000Z', [
      [
        [80, 8],
        [82.5, 6],
      ],
      [],
      [
        [0, 12],
        [10, 12],
      ],
    ]);

    expect(await listWorkoutRows(db, owner)).toEqual([
      {
        id: earlier.id,
        startedAt: '2025-01-02T08:00:00.000Z',
        endedAt: '2025-01-02T08:50:00.000Z',
        timezone: 'Asia/Tokyo',
        routineId: null,
        routineName: null,
        exerciseCount: 2,
        setCount: 4,
        exerciseIds: [earlier.exerciseIds[0], earlier.exerciseIds[2]],
        volumeKg: 1255,
      },
      {
        id: later.id,
        startedAt: '2026-11-24T08:00:00.000Z',
        endedAt: '2026-11-24T08:50:00.000Z',
        timezone: 'Asia/Tokyo',
        routineId: null,
        routineName: null,
        exerciseCount: 1,
        setCount: 1,
        exerciseIds: later.exerciseIds,
        volumeKg: 204.117,
      },
    ]);
  });

  it('keeps a workout of bodyweight only, and one whose exercises were removed', async () => {
    const bodyweight = await lifted('2026-11-23T08:00:00.000Z', [[[0, 10]]]);
    const emptied = await lifted('2026-11-24T08:00:00.000Z', [[[80, 8]]]);
    await removeWorkoutExercise(db, owner, emptied.id, emptied.weIds[0] ?? '');

    const list = await listWorkoutRows(db, owner);

    expect(list.map((w) => [w.id, w.volumeKg, w.setCount, w.exerciseIds])).toEqual([
      [bodyweight.id, 0, 1, bodyweight.exerciseIds],
      [emptied.id, 0, 0, []],
    ]);
  });

  it('names an exercise done twice once, in the order of the workout', async () => {
    const id = randomUUID();
    await startWorkout(db, owner, {
      id,
      startedAt: '2026-11-24T08:00:00.000Z',
      timezone: 'Europe/Amsterdam',
    });
    const ids = [randomUUID(), randomUUID()] as const;
    for (const exerciseId of ids) {
      await createExercise(db, owner, { id: exerciseId, name: `Lift ${exerciseId}` });
    }
    for (const exerciseId of [ids[1], ids[0], ids[1]]) {
      const weId = randomUUID();
      await addWorkoutExercise(db, owner, id, { id: weId, exerciseId });
      await addSet(db, owner, weId, { id: randomUUID(), weightKg: 50, reps: 5, rir: null });
    }
    await finishWorkout(db, owner, id, '2026-11-24T09:00:00.000Z');

    expect(await listWorkoutRows(db, owner)).toMatchObject([
      { exerciseCount: 3, setCount: 3, exerciseIds: [ids[1], ids[0]], volumeKg: 750 },
    ]);
  });

  it('has the routine by its name then, without an id once it is deleted', async () => {
    const routineId = randomUUID();
    await createRoutine(db, owner, { id: routineId, name: 'Push day' });
    const id = randomUUID();
    const exerciseId = randomUUID();
    const weId = randomUUID();
    await createExercise(db, owner, { id: exerciseId, name: 'Lift' });
    await startWorkout(db, owner, {
      id,
      startedAt: '2026-11-24T08:00:00.000Z',
      timezone: 'Europe/Amsterdam',
      routine: { id: routineId, name: 'Push day' },
    });
    await addWorkoutExercise(db, owner, id, { id: weId, exerciseId });
    await addSet(db, owner, weId, { id: randomUUID(), weightKg: 50, reps: 5, rir: null });
    await finishWorkout(db, owner, id, '2026-11-24T09:00:00.000Z');
    await updateRoutine(db, owner, routineId, { name: 'Chest day' });

    expect(await listWorkoutRows(db, owner)).toMatchObject([
      { routineId, routineName: 'Push day' },
    ]);

    await deleteRoutine(db, owner, routineId);

    expect(await listWorkoutRows(db, owner)).toMatchObject([
      { routineId: null, routineName: 'Push day' },
    ]);
  });

  it('leaves out the workout in progress and other users', async () => {
    const other = randomUUID();
    await db.insert(users).values({ id: other });
    await completed('2026-11-23T08:00:00.000Z', [1], other);
    await startWorkout(db, owner, {
      id: randomUUID(),
      startedAt: '2026-11-24T08:00:00.000Z',
      timezone: 'Europe/Amsterdam',
    });

    expect(await listWorkoutRows(db, owner)).toEqual([]);
  });
});

describe('GET /api/workouts/rows', () => {
  it('answers in the shared shape', async () => {
    const { id } = await lifted('2026-11-24T08:00:00.000Z', [[[80, 8]]]);

    const res = await createApp({ db }).request('/api/workouts/rows');

    expect(res.status).toBe(200);
    const { workouts: list } = workoutRowsSchema.parse(await res.json());
    expect(list.map((w) => [w.id, w.volumeKg])).toEqual([[id, 640]]);
  });
});
