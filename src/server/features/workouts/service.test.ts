import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OWNER_USER_ID } from '../../../shared/owner.ts';
import { exercises, plannedSets, routines, sets, users, workouts } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { ApiProblem } from '../../problem.ts';
import { createTestDb } from '../../test/db.ts';
import { createExercise } from '../exercises/service.ts';
import { createRoutine, deleteRoutine, updateRoutine } from '../routines/service.ts';
import {
  addSet,
  addWorkoutExercise,
  deleteSet,
  deleteWorkout,
  finishWorkout,
  getActiveWorkout,
  getWorkout,
  orderWorkoutExercises,
  removeWorkoutExercise,
  startWorkout,
  updateSet,
} from './service.ts';

let db: Db;
let close: () => Promise<void>;
const owner = OWNER_USER_ID;
const START = '2026-11-22T08:00:00.000Z';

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

async function start(userId = owner) {
  const id = randomUUID();
  await startWorkout(db, userId, { id, startedAt: START, timezone: 'Europe/Amsterdam' });
  return id;
}

async function workoutWithExercise() {
  const workoutId = await start();
  const exerciseId = await exercise();
  const weId = randomUUID();
  await addWorkoutExercise(db, owner, workoutId, { id: weId, exerciseId });
  return { workoutId, exerciseId, weId };
}

const set = (weightKg: number, reps: number, rir: number | null = null) => ({
  id: randomUUID(),
  weightKg,
  reps,
  rir,
});

describe('starting a workout', () => {
  it('starts one and returns it as the active workout', async () => {
    const id = await start();

    const active = await getActiveWorkout(db, owner);

    expect(active).toMatchObject({ id, startedAt: START, endedAt: null, exercises: [] });
  });

  it('is idempotent for the same id', async () => {
    const id = await start();

    const again = await startWorkout(db, owner, {
      id,
      startedAt: START,
      timezone: 'Europe/Amsterdam',
    });

    expect(again.created).toBe(false);
  });

  it('refuses a second workout while one is in progress, naming the active one', async () => {
    const active = await start();

    const error: unknown = await start().then(
      () => null,
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiProblem);
    expect((error as ApiProblem).code).toBe('workout_in_progress');
    expect((error as ApiProblem).details).toEqual({ activeWorkoutId: active });
  });

  it('has no active workout when none is in progress', async () => {
    expect(await getActiveWorkout(db, owner)).toBeNull();
  });
});

describe('exercises in a workout', () => {
  it('appends exercises in order with their names', async () => {
    const workoutId = await start();
    const bench = await exercise('Bench press');
    const row = await exercise('Row');
    await addWorkoutExercise(db, owner, workoutId, { id: randomUUID(), exerciseId: bench });
    await addWorkoutExercise(db, owner, workoutId, { id: randomUUID(), exerciseId: row });

    const detail = await getWorkout(db, owner, workoutId);

    expect(detail.exercises.map((e) => [e.position, e.name])).toEqual([
      [0, 'Bench press'],
      [1, 'Row'],
    ]);
  });

  it("refuses another user's exercise", async () => {
    const workoutId = await start();
    const theirs = await exercise('Squat', await otherUser());

    expect(
      await problemCode(
        addWorkoutExercise(db, owner, workoutId, { id: randomUUID(), exerciseId: theirs }),
      ),
    ).toBe('not_found');
  });

  it("refuses adding to another user's workout", async () => {
    const other = await otherUser();
    const theirWorkout = await start(other);
    const mine = await exercise();

    expect(
      await problemCode(
        addWorkoutExercise(db, owner, theirWorkout, { id: randomUUID(), exerciseId: mine }),
      ),
    ).toBe('not_found');
  });

  it('removes an exercise with its sets', async () => {
    const { workoutId, weId } = await workoutWithExercise();
    await addSet(db, owner, weId, set(80, 8));

    await removeWorkoutExercise(db, owner, workoutId, weId);

    expect((await getWorkout(db, owner, workoutId)).exercises).toEqual([]);
    expect(await db.select().from(sets)).toHaveLength(0);
  });
});

describe('the order of exercises', () => {
  /** A workout with exercises A, B and C; `pick` gives their workout exercise ids by letter. */
  async function abc() {
    const workoutId = await start();
    const ids: Record<string, string> = {};
    for (const name of ['A', 'B', 'C']) {
      const id = randomUUID();
      ids[name] = id;
      await addWorkoutExercise(db, owner, workoutId, { id, exerciseId: await exercise(name) });
    }
    const pick = (letters: string) => Array.from(letters).map((letter) => ids[letter] ?? '');
    return { workoutId, pick };
  }

  const order = (w: { exercises: { name: string }[] }) => w.exercises.map((e) => e.name).join('');

  it('takes a new order and numbers the positions from 0', async () => {
    const { workoutId, pick } = await abc();

    const answer = await orderWorkoutExercises(db, owner, workoutId, pick('CAB'));

    expect(order(answer)).toBe('CAB');
    const stored = await getWorkout(db, owner, workoutId);
    expect(order(stored)).toBe('CAB');
    expect(stored.exercises.map((e) => e.position)).toEqual([0, 1, 2]);
  });

  it('keeps the place of exercises not named and ignores unknown ids', async () => {
    const { workoutId, pick } = await abc();

    await orderWorkoutExercises(db, owner, workoutId, [randomUUID(), ...pick('CB')]);

    expect(order(await getWorkout(db, owner, workoutId))).toBe('ACB');
  });

  it('can be repeated', async () => {
    const { workoutId, pick } = await abc();

    await orderWorkoutExercises(db, owner, workoutId, pick('CAB'));
    await orderWorkoutExercises(db, owner, workoutId, pick('CAB'));

    expect(order(await getWorkout(db, owner, workoutId))).toBe('CAB');
  });

  it('closes the gap a removed exercise left, and later exercises come last', async () => {
    const { workoutId, pick } = await abc();
    await removeWorkoutExercise(db, owner, workoutId, pick('A')[0] ?? '');

    await orderWorkoutExercises(db, owner, workoutId, pick('CB'));
    await addWorkoutExercise(db, owner, workoutId, {
      id: randomUUID(),
      exerciseId: await exercise('D'),
    });

    const stored = await getWorkout(db, owner, workoutId);
    expect(stored.exercises.map((e) => [e.name, e.position])).toEqual([
      ['C', 0],
      ['B', 1],
      ['D', 2],
    ]);
  });

  it("answers not_found for another user's workout and leaves it alone", async () => {
    const { workoutId, pick } = await abc();

    expect(
      await problemCode(orderWorkoutExercises(db, await otherUser(), workoutId, pick('CAB'))),
    ).toBe('not_found');
    expect(order(await getWorkout(db, owner, workoutId))).toBe('ABC');
  });
});

describe('editing a finished workout', () => {
  it('takes another exercise, its sets and a new order, and stays finished', async () => {
    const { workoutId, weId } = await workoutWithExercise();
    await addSet(db, owner, weId, set(80, 8));
    await finishWorkout(db, owner, workoutId, '2026-11-22T09:00:00.000Z');

    const added = randomUUID();
    await addWorkoutExercise(db, owner, workoutId, {
      id: added,
      exerciseId: await exercise('Row'),
    });
    await addSet(db, owner, added, set(60, 10));
    await orderWorkoutExercises(db, owner, workoutId, [added, weId]);

    const stored = await getWorkout(db, owner, workoutId);
    expect(stored.endedAt).toBe('2026-11-22T09:00:00.000Z');
    expect(stored.exercises.map((e) => [e.name, e.sets.length])).toEqual([
      ['Row', 1],
      ['Bench press', 1],
    ]);
  });
});

describe('sets', () => {
  it('logs sets in order, storing effort as RPE and returning RIR', async () => {
    const { workoutId, weId } = await workoutWithExercise();

    await addSet(db, owner, weId, set(80, 8, 3));
    await addSet(db, owner, weId, set(82.5, 6, 1.5));

    const [stored] = await db.select({ rpe: sets.rpe }).from(sets).orderBy(sets.position);
    expect(stored?.rpe).toBe('7.0');
    const logged = (await getWorkout(db, owner, workoutId)).exercises[0]?.sets;
    expect(logged?.map((s) => [s.position, s.weightKg, s.reps, s.rir])).toEqual([
      [0, 80, 8, 3],
      [1, 82.5, 6, 1.5],
    ]);
  });

  it('is idempotent for the same set id', async () => {
    const { weId } = await workoutWithExercise();
    const first = set(80, 8);

    await addSet(db, owner, weId, first);
    const again = await addSet(db, owner, weId, first);

    expect(again.created).toBe(false);
    expect(await db.select().from(sets)).toHaveLength(1);
  });

  it('edits a set, including clearing RIR and setting RIR 0', async () => {
    const { weId } = await workoutWithExercise();
    const s = set(80, 8, 2);
    await addSet(db, owner, weId, s);

    expect((await updateSet(db, owner, s.id, { rir: null })).rir).toBeNull();
    expect((await updateSet(db, owner, s.id, { rir: 0, reps: 9 })).rir).toBe(0);
    expect((await updateSet(db, owner, s.id, { weightKg: 85 })).weightKg).toBe(85);
  });

  it('keeps weights to 4 decimals, so a weight entered in pounds shows the same again', async () => {
    const { weId } = await workoutWithExercise();
    const s = set(20.4117, 10);
    expect((await addSet(db, owner, weId, s)).set.weightKg).toBe(20.4117);
    expect((await updateSet(db, owner, s.id, { weightKg: 22.6796 })).weightKg).toBe(22.6796);
  });

  it('deletes a set', async () => {
    const { workoutId, weId } = await workoutWithExercise();
    const s = set(80, 8);
    await addSet(db, owner, weId, s);

    await deleteSet(db, owner, s.id);

    expect((await getWorkout(db, owner, workoutId)).exercises[0]?.sets).toEqual([]);
  });

  it("answers not_found for another user's set", async () => {
    const { weId } = await workoutWithExercise();
    const s = set(80, 8);
    await addSet(db, owner, weId, s);
    const other = await otherUser();

    expect(await problemCode(updateSet(db, other, s.id, { reps: 1 }))).toBe('not_found');
    expect(await problemCode(deleteSet(db, other, s.id))).toBe('not_found');
    expect(await problemCode(addSet(db, other, weId, set(1, 1)))).toBe('not_found');
  });
});

describe('finishing and discarding', () => {
  it('refuses to finish a workout without sets', async () => {
    const { workoutId } = await workoutWithExercise();

    expect(await problemCode(finishWorkout(db, owner, workoutId, '2026-11-22T09:00:00.000Z'))).toBe(
      'workout_empty',
    );
  });

  it('finishes a workout with sets, leaving no active workout', async () => {
    const { workoutId, weId } = await workoutWithExercise();
    await addSet(db, owner, weId, set(80, 8));

    const done = await finishWorkout(db, owner, workoutId, '2026-11-22T09:00:00.000Z');

    expect(done.endedAt).toBe('2026-11-22T09:00:00.000Z');
    expect(await getActiveWorkout(db, owner)).toBeNull();
  });

  it('refuses an end before the start', async () => {
    const { workoutId, weId } = await workoutWithExercise();
    await addSet(db, owner, weId, set(80, 8));

    expect(await problemCode(finishWorkout(db, owner, workoutId, '2026-11-22T07:00:00.000Z'))).toBe(
      'invalid_input',
    );
  });

  it('discards a workout with everything in it', async () => {
    const { workoutId, weId } = await workoutWithExercise();
    await addSet(db, owner, weId, set(80, 8));

    await deleteWorkout(db, owner, workoutId);

    expect(await getActiveWorkout(db, owner)).toBeNull();
    expect(await db.select().from(sets)).toHaveLength(0);
  });

  it("answers not_found for another user's workout", async () => {
    const theirs = await start(await otherUser());

    expect(await problemCode(getWorkout(db, owner, theirs))).toBe('not_found');
    expect(await problemCode(deleteWorkout(db, owner, theirs))).toBe('not_found');
  });
});

describe('starting from a routine', () => {
  async function routine(name = 'Push day', userId = owner) {
    const id = randomUUID();
    await createRoutine(db, userId, { id, name });
    return id;
  }

  async function startFrom(routineId: string, name = 'Push day') {
    const input = {
      id: randomUUID(),
      startedAt: START,
      timezone: 'Europe/Amsterdam',
      routine: { id: routineId, name },
    };
    return { input, ...(await startWorkout(db, owner, input)) };
  }

  it('keeps the routine and its name', async () => {
    const routineId = await routine();
    const { workout } = await startFrom(routineId);

    expect(workout.routine).toEqual({ id: routineId, name: 'Push day' });
    expect((await getActiveWorkout(db, owner))?.routine).toEqual(workout.routine);
  });

  it('is null for a free-form workout', async () => {
    const id = await start();

    expect((await getWorkout(db, owner, id)).routine).toBeNull();
  });

  it('keeps the name it started with, also when the routine is renamed or deleted', async () => {
    const routineId = await routine();
    const { workout } = await startFrom(routineId);

    await updateRoutine(db, owner, routineId, { name: 'Chest day' });
    expect((await getWorkout(db, owner, workout.id)).routine).toEqual({
      id: routineId,
      name: 'Push day',
    });
    await deleteRoutine(db, owner, routineId);
    expect((await getWorkout(db, owner, workout.id)).routine).toEqual({
      id: null,
      name: 'Push day',
    });
  });

  it('starts without the id when the routine is gone', async () => {
    const { workout, created } = await startFrom(randomUUID());

    expect(created).toBe(true);
    expect(workout.routine).toEqual({ id: null, name: 'Push day' });
  });

  it("starts without the id of another user's routine", async () => {
    const theirs = await routine('Push day', await otherUser());

    expect((await startFrom(theirs)).workout.routine).toEqual({ id: null, name: 'Push day' });
  });

  it('is idempotent', async () => {
    const { input, workout } = await startFrom(await routine());

    expect(await startWorkout(db, owner, input)).toEqual({ workout, created: false });
  });
});

describe('planned sets', () => {
  const planned = (weightKg: number | null, reps: number, rir: number | null) => ({
    id: randomUUID(),
    weightKg,
    reps,
    rir,
  });

  it('come back in order, with open weight and effort', async () => {
    const workoutId = await start();
    const exerciseId = await exercise();
    const id = randomUUID();
    // 45 lb survives the round trip.
    const plan = [planned(60, 12, 3), planned(20.4117, 8, 0.5), planned(null, 6, null)];

    const added = await addWorkoutExercise(db, owner, workoutId, {
      id,
      exerciseId,
      plannedSets: plan,
    });

    expect(added).toMatchObject({ created: true, workoutExercise: { plannedSets: plan } });
    const [stored] = (await getWorkout(db, owner, workoutId)).exercises;
    expect(stored).toMatchObject({ id, sets: [], plannedSets: plan });
  });

  it('are none for an exercise added without a plan', async () => {
    const { workoutId } = await workoutWithExercise();

    expect((await getWorkout(db, owner, workoutId)).exercises[0]?.plannedSets).toEqual([]);
  });

  it('are added once when the request is repeated', async () => {
    const workoutId = await start();
    const input = {
      id: randomUUID(),
      exerciseId: await exercise(),
      plannedSets: [planned(80, 8, 2)],
    };
    const first = await addWorkoutExercise(db, owner, workoutId, input);

    const second = await addWorkoutExercise(db, owner, workoutId, input);

    expect(second).toEqual({ workoutExercise: first.workoutExercise, created: false });
    expect(await db.select().from(plannedSets)).toHaveLength(1);
  });

  it('are added once when the request is repeated before the first is saved', async () => {
    const workoutId = await start();
    const input = {
      id: randomUUID(),
      exerciseId: await exercise(),
      plannedSets: [planned(80, 8, 2)],
    };

    const answers = await Promise.all([
      addWorkoutExercise(db, owner, workoutId, input),
      addWorkoutExercise(db, owner, workoutId, input),
    ]);

    expect(answers.map((a) => a.created).sort()).toEqual([false, true]);
    expect(answers[0].workoutExercise).toEqual(answers[1].workoutExercise);
  });

  it('refuse an id that is in use, and then nothing is added', async () => {
    const workoutId = await start();
    const exerciseId = await exercise();
    const taken = planned(80, 8, 2);
    await addWorkoutExercise(db, owner, workoutId, {
      id: randomUUID(),
      exerciseId,
      plannedSets: [taken],
    });

    const again = addWorkoutExercise(db, owner, workoutId, {
      id: randomUUID(),
      exerciseId,
      plannedSets: [planned(70, 8, 2), taken],
    });

    expect(await problemCode(again)).toBe('id_conflict');
    expect((await getWorkout(db, owner, workoutId)).exercises).toHaveLength(1);
    expect(await db.select().from(plannedSets)).toHaveLength(1);
  });

  it('are not sets that were done: a workout with only those cannot be finished', async () => {
    const workoutId = await start();
    await addWorkoutExercise(db, owner, workoutId, {
      id: randomUUID(),
      exerciseId: await exercise(),
      plannedSets: [planned(80, 8, 2)],
    });

    expect(await problemCode(finishWorkout(db, owner, workoutId, START))).toBe('workout_empty');
  });
});
