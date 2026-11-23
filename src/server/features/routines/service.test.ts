import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OWNER_USER_ID } from '../../../shared/owner.ts';
import type { PlannedSet, Routine } from '../../../shared/routines.ts';
import { NO_SCHEDULE, type Schedule } from '../../../shared/schedule.ts';
import { exercises, routines, routineSets, users, workouts } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { ApiProblem } from '../../problem.ts';
import { createTestDb } from '../../test/db.ts';
import { createExercise } from '../exercises/service.ts';
import { addWorkoutExercise, getWorkout, startWorkout } from '../workouts/service.ts';
import {
  addRoutineExercise,
  createRoutine,
  deleteRoutine,
  listRoutines,
  orderRoutineExercises,
  removeRoutineExercise,
  setPlannedSets,
  updateRoutine,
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
  await db.delete(routines);
  await db.delete(exercises);
  await db.delete(users).where(sql`${users.id} <> ${OWNER_USER_ID}`);
});

async function problemCode(promise: Promise<unknown>): Promise<string | null> {
  const error: unknown = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  return error instanceof ApiProblem ? error.code : null;
}

async function otherUser() {
  const id = randomUUID();
  await db.insert(users).values({ id });
  return id;
}

async function exercise(name = 'Bench press', userId = owner) {
  const id = randomUUID();
  await createExercise(db, userId, { id, name });
  return id;
}

async function routine(name = 'Push', userId = owner) {
  const id = randomUUID();
  await createRoutine(db, userId, { id, name });
  return id;
}

const planned = (overrides: Partial<PlannedSet> = {}): PlannedSet => ({
  id: randomUUID(),
  weightKg: 80,
  reps: 8,
  rir: 2,
  ...overrides,
});

async function add(routineId: string, exerciseId: string, sets = [planned()]) {
  const id = randomUUID();
  await addRoutineExercise(db, owner, routineId, { id, exerciseId, sets });
  return id;
}

async function only(): Promise<Routine> {
  const list = await listRoutines(db, owner);
  const [first] = list;
  if (!first || list.length !== 1) throw new Error(`Expected one routine, got ${list.length}`);
  return first;
}

describe('createRoutine and listRoutines', () => {
  it('creates an empty routine that does not recur', async () => {
    const id = randomUUID();

    const { routine: created, created: isNew } = await createRoutine(db, owner, {
      id,
      name: 'Push',
    });

    expect(isNew).toBe(true);
    expect(created).toEqual({ id, name: 'Push', schedule: NO_SCHEDULE, exercises: [] });
    expect(await listRoutines(db, owner)).toEqual([created]);
  });

  it('returns the existing routine unchanged when sent again', async () => {
    const id = await routine('Push');
    await updateRoutine(db, owner, id, { name: 'Push A' });

    const again = await createRoutine(db, owner, { id, name: 'Push' });

    expect(again.created).toBe(false);
    expect(again.routine.name).toBe('Push A');
  });

  it('creates it once when sent twice at the same time', async () => {
    const id = randomUUID();

    const results = await Promise.all([
      createRoutine(db, owner, { id, name: 'Push' }),
      createRoutine(db, owner, { id, name: 'Push' }),
    ]);

    expect(results.map((r) => r.routine.id)).toEqual([id, id]);
    expect(await listRoutines(db, owner)).toHaveLength(1);
  });

  it("refuses another user's id", async () => {
    const id = await routine('Theirs', await otherUser());

    expect(await problemCode(createRoutine(db, owner, { id, name: 'Mine' }))).toBe('id_conflict');
  });

  it('allows the same name twice', async () => {
    await routine('Push');
    await routine('push');

    expect(await listRoutines(db, owner)).toHaveLength(2);
  });

  it('lists by name, ignoring case, and only the own ones', async () => {
    await routine('legs');
    await routine('Arms');
    await routine('Push');
    await routine('Theirs', await otherUser());

    expect((await listRoutines(db, owner)).map((r) => r.name)).toEqual(['Arms', 'legs', 'Push']);
  });

  it('gives each routine its own exercises and sets, in order', async () => {
    const [bench, squat] = [await exercise('Bench'), await exercise('Squat')];
    const [push, legs] = [await routine('Push'), await routine('Legs')];
    await add(push, bench, [planned({ reps: 10 }), planned({ reps: 8 }), planned({ reps: 6 })]);
    await add(push, squat, [planned({ reps: 5 })]);
    await add(legs, squat, [planned({ reps: 3 })]);

    const shown = (await listRoutines(db, owner)).map((r) => [
      r.name,
      r.exercises.map((e) => [e.name, e.position, e.sets.map((s) => s.reps)]),
    ]);

    expect(shown).toEqual([
      ['Legs', [['Squat', 0, [3]]]],
      [
        'Push',
        [
          ['Bench', 0, [10, 8, 6]],
          ['Squat', 1, [5]],
        ],
      ],
    ]);
  });
});

describe('updateRoutine', () => {
  it('renames and keeps the schedule', async () => {
    const id = await routine();
    await updateRoutine(db, owner, id, { schedule: { kind: 'weekdays', days: [1, 4] } });

    const updated = await updateRoutine(db, owner, id, { name: 'Pull' });

    expect(updated).toMatchObject({ name: 'Pull', schedule: { kind: 'weekdays', days: [1, 4] } });
    expect(await only()).toEqual(updated);
  });

  it('switches between the kinds of schedule and keeps the name', async () => {
    const id = await routine();
    const schedules: Schedule[] = [
      { kind: 'interval', everyDays: 3, startDate: '2026-11-24' },
      { kind: 'weekdays', days: [2, 7] },
      { kind: 'none' },
      { kind: 'interval', everyDays: 365, startDate: '2028-02-29' },
    ];
    for (const schedule of schedules) {
      await updateRoutine(db, owner, id, { schedule });
      expect(await only()).toMatchObject({ name: 'Push', schedule });
    }
  });

  it("answers not_found for another user's routine and leaves it alone", async () => {
    const other = await otherUser();
    const id = await routine('Theirs', other);

    expect(await problemCode(updateRoutine(db, owner, id, { name: 'Mine' }))).toBe('not_found');
    expect((await listRoutines(db, other))[0]?.name).toBe('Theirs');
  });
});

describe('deleteRoutine', () => {
  it('deletes it and leaves workouts and exercises alone', async () => {
    const bench = await exercise();
    const id = await routine();
    await add(id, bench);
    const workoutId = randomUUID();
    await startWorkout(db, owner, {
      id: workoutId,
      startedAt: '2026-11-24T08:00:00.000Z',
      timezone: 'Europe/Amsterdam',
    });
    await addWorkoutExercise(db, owner, workoutId, { id: randomUUID(), exerciseId: bench });

    await deleteRoutine(db, owner, id);

    expect(await listRoutines(db, owner)).toEqual([]);
    expect((await getWorkout(db, owner, workoutId)).exercises).toHaveLength(1);
  });

  it("answers not_found for an unknown and another user's routine", async () => {
    const id = await routine('Theirs', await otherUser());

    expect(await problemCode(deleteRoutine(db, owner, id))).toBe('not_found');
    expect(await problemCode(deleteRoutine(db, owner, randomUUID()))).toBe('not_found');
  });
});

describe('addRoutineExercise', () => {
  it('adds at the end and keeps weights, reps and effort as planned', async () => {
    const id = await routine();
    await add(id, await exercise('Squat'));
    const sets = [
      planned({ weightKg: 20.4117, reps: 10, rir: 2.5 }), // 45 lb
      planned({ weightKg: 0, reps: 8, rir: 0 }),
      planned({ weightKg: null, reps: 6, rir: null }),
    ];
    const exerciseId = await exercise('Bench');
    const reId = randomUUID();

    const result = await addRoutineExercise(db, owner, id, { id: reId, exerciseId, sets });

    expect(result).toEqual({
      created: true,
      routineExercise: { id: reId, exerciseId, name: 'Bench', position: 1, sets },
    });
    expect((await only()).exercises[1]).toEqual(result.routineExercise);
  });

  it('returns the existing one unchanged when sent again', async () => {
    const id = await routine();
    const input = { id: randomUUID(), exerciseId: await exercise(), sets: [planned()] };
    await addRoutineExercise(db, owner, id, input);
    const changed = [planned({ reps: 5 }), planned({ reps: 4 })];
    await setPlannedSets(db, owner, id, input.id, changed);

    const again = await addRoutineExercise(db, owner, id, input);

    expect(again.created).toBe(false);
    expect(again.routineExercise.sets).toEqual(changed);
    expect((await only()).exercises).toHaveLength(1);
  });

  it('adds it once when sent twice at the same time', async () => {
    const id = await routine();
    const input = { id: randomUUID(), exerciseId: await exercise(), sets: [planned()] };

    const results = await Promise.all([
      addRoutineExercise(db, owner, id, input),
      addRoutineExercise(db, owner, id, input),
    ]);

    expect(results.map((r) => r.routineExercise.id)).toEqual([input.id, input.id]);
    expect((await only()).exercises).toHaveLength(1);
  });

  it('allows the same exercise twice', async () => {
    const id = await routine();
    const bench = await exercise();
    await add(id, bench);
    await add(id, bench);

    expect((await only()).exercises).toHaveLength(2);
  });

  it("refuses another user's exercise and another user's routine", async () => {
    const other = await otherUser();
    const theirs = await exercise('Theirs', other);
    const theirRoutine = await routine('Theirs', other);
    const input = { id: randomUUID(), exerciseId: theirs, sets: [planned()] };

    expect(await problemCode(addRoutineExercise(db, owner, await routine(), input))).toBe(
      'not_found',
    );
    expect(
      await problemCode(
        addRoutineExercise(db, owner, theirRoutine, { ...input, exerciseId: await exercise() }),
      ),
    ).toBe('not_found');
  });

  it('refuses an id used in another routine, and a set id used elsewhere, adding nothing', async () => {
    const [push, legs] = [await routine('Push'), await routine('Legs')];
    const bench = await exercise();
    const set = planned();
    const reId = await add(push, bench, [set]);

    expect(
      await problemCode(
        addRoutineExercise(db, owner, legs, { id: reId, exerciseId: bench, sets: [planned()] }),
      ),
    ).toBe('id_conflict');
    expect(
      await problemCode(
        addRoutineExercise(db, owner, legs, {
          id: randomUUID(),
          exerciseId: bench,
          sets: [planned(), set],
        }),
      ),
    ).toBe('id_conflict');
    const [first] = await listRoutines(db, owner);
    expect(first).toMatchObject({ name: 'Legs', exercises: [] });
  });
});

describe('setPlannedSets', () => {
  it('replaces the sets as a whole; repeating changes nothing', async () => {
    const id = await routine();
    const kept = planned({ reps: 8 });
    const reId = await add(id, await exercise(), [planned(), kept]);
    const sets = [planned({ reps: 12 }), { ...kept, reps: 6 }, planned({ weightKg: null })];

    const result = await setPlannedSets(db, owner, id, reId, sets);
    await setPlannedSets(db, owner, id, reId, sets);

    expect(result.sets).toEqual(sets);
    expect((await only()).exercises[0]?.sets).toEqual(sets);
    expect(await db.select().from(routineSets)).toHaveLength(3);
  });

  it('refuses a set id used elsewhere and keeps the old sets', async () => {
    const id = await routine();
    const elsewhere = planned();
    const old = planned();
    await add(id, await exercise('Squat'), [elsewhere]);
    const reId = await add(id, await exercise(), [old]);

    expect(await problemCode(setPlannedSets(db, owner, id, reId, [planned(), elsewhere]))).toBe(
      'id_conflict',
    );
    expect((await only()).exercises[1]?.sets).toEqual([old]);
  });

  it('answers not_found for a removed exercise and the wrong or a foreign routine', async () => {
    const [push, legs] = [await routine('Push'), await routine('Legs')];
    const reId = await add(push, await exercise());
    const stranger = await otherUser();

    expect(await problemCode(setPlannedSets(db, owner, legs, reId, [planned()]))).toBe('not_found');
    expect(await problemCode(setPlannedSets(db, stranger, push, reId, [planned()]))).toBe(
      'not_found',
    );
    await removeRoutineExercise(db, owner, push, reId);
    expect(await problemCode(setPlannedSets(db, owner, push, reId, [planned()]))).toBe('not_found');
  });
});

describe('orderRoutineExercises and removeRoutineExercise', () => {
  async function three() {
    const id = await routine();
    const ids = [
      await add(id, await exercise('A')),
      await add(id, await exercise('B')),
      await add(id, await exercise('C')),
    ] as const;
    return { id, ids };
  }
  const names = (r: Routine) => r.exercises.map((e) => `${e.name}${e.position}`);

  it('orders like applyOrder: unknown ids ignored, unnamed keep their place', async () => {
    const { id, ids } = await three();
    const [a, b, c] = ids;

    expect(names(await orderRoutineExercises(db, owner, id, [c, a, b]))).toEqual([
      'C0',
      'A1',
      'B2',
    ]);
    expect(names(await orderRoutineExercises(db, owner, id, [b, randomUUID(), c]))).toEqual([
      'B0',
      'A1',
      'C2',
    ]);
    expect(names(await only())).toEqual(['B0', 'A1', 'C2']);
  });

  it('removes one and keeps the order of the rest; a new one goes last', async () => {
    const { id, ids } = await three();

    await removeRoutineExercise(db, owner, id, ids[1]);
    await add(id, await exercise('D'));

    expect((await only()).exercises.map((e) => e.name)).toEqual(['A', 'C', 'D']);
  });

  it("answers not_found for another user's routine and changes nothing", async () => {
    const { id, ids } = await three();
    const [a, b, c] = ids;
    const other = await otherUser();

    expect(await problemCode(orderRoutineExercises(db, other, id, [c, b, a]))).toBe('not_found');
    expect(await problemCode(removeRoutineExercise(db, other, id, a))).toBe('not_found');
    expect(names(await only())).toEqual(['A0', 'B1', 'C2']);
  });
});
