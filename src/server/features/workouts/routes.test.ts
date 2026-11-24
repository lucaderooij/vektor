import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../../../shared/api-error.ts';
import {
  activeWorkoutSchema,
  workoutDetailSchema,
  workoutSetSchema,
} from '../../../shared/workouts.ts';
import { createApp } from '../../app.ts';
import { exercises, routines, workouts } from '../../db/schema.ts';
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
  await db.delete(routines);
  await db.delete(exercises);
});

function call(method: string, path: string, body?: unknown) {
  return createApp({ db }).request(`/api${path}`, {
    method,
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
  });
}

const error = async (res: Response) => apiErrorSchema.parse(await res.json()).error;

async function startedWorkoutWithExercise() {
  const workoutId = randomUUID();
  const exerciseId = randomUUID();
  const weId = randomUUID();
  await call('POST', '/exercises', { id: exerciseId, name: 'Bench press' });
  await call('POST', '/workouts', {
    id: workoutId,
    startedAt: '2026-11-22T08:00:00.000Z',
    timezone: 'Europe/Amsterdam',
  });
  await call('POST', `/workouts/${workoutId}/exercises`, { id: weId, exerciseId });
  return { workoutId, weId };
}

describe('workout lifecycle over HTTP', () => {
  it('starts (201), repeats (200) and refuses a second workout (409 with its id)', async () => {
    const id = randomUUID();
    const body = { id, startedAt: '2026-11-22T08:00:00.000Z', timezone: 'Europe/Amsterdam' };

    expect((await call('POST', '/workouts', body)).status).toBe(201);
    expect((await call('POST', '/workouts', body)).status).toBe(200);
    const second = await call('POST', '/workouts', { ...body, id: randomUUID() });
    expect(second.status).toBe(409);
    expect(await error(second)).toMatchObject({
      code: 'workout_in_progress',
      details: { activeWorkoutId: id },
    });
  });

  it('reports no active workout as null', async () => {
    const res = await call('GET', '/workouts/active');

    expect(res.status).toBe(200);
    expect(activeWorkoutSchema.parse(await res.json()).workout).toBeNull();
  });

  it('logs, edits and deletes a set, then finishes and deletes the workout', async () => {
    const { workoutId, weId } = await startedWorkoutWithExercise();

    const empty = await call('PATCH', `/workouts/${workoutId}`, {
      endedAt: '2026-11-22T09:00:00.000Z',
    });
    expect(empty.status).toBe(409);
    expect((await error(empty)).code).toBe('workout_empty');

    const setId = randomUUID();
    const added = await call('POST', `/workout-exercises/${weId}/sets`, {
      id: setId,
      weightKg: 80,
      reps: 8,
      rir: 2,
    });
    expect(added.status).toBe(201);
    expect(workoutSetSchema.parse(await added.json())).toMatchObject({ weightKg: 80, rir: 2 });

    const edited = await call('PATCH', `/sets/${setId}`, { rir: null });
    expect(edited.status).toBe(200);
    expect(workoutSetSchema.parse(await edited.json()).rir).toBeNull();

    const active = activeWorkoutSchema.parse(await (await call('GET', '/workouts/active')).json());
    expect(active.workout?.exercises[0]?.sets).toHaveLength(1);

    const finished = await call('PATCH', `/workouts/${workoutId}`, {
      endedAt: '2026-11-22T09:00:00.000Z',
    });
    expect(finished.status).toBe(200);
    expect(workoutDetailSchema.parse(await finished.json()).endedAt).not.toBeNull();

    expect((await call('DELETE', `/sets/${setId}`)).status).toBe(204);
    expect((await call('DELETE', `/workouts/${workoutId}/exercises/${weId}`)).status).toBe(204);
    expect((await call('DELETE', `/workouts/${workoutId}`)).status).toBe(204);
    expect((await call('GET', `/workouts/${workoutId}`)).status).toBe(404);
  });

  it.each([
    ['negative weight', { weightKg: -1, reps: 5, rir: null }],
    ['RIR out of range', { weightKg: 80, reps: 5, rir: 12 }],
    ['missing reps', { weightKg: 80, rir: null }],
  ])('answers 400 for a set with %s', async (_label, body) => {
    const { weId } = await startedWorkoutWithExercise();

    const res = await call('POST', `/workout-exercises/${weId}/sets`, {
      id: randomUUID(),
      ...body,
    });

    expect(res.status).toBe(400);
    expect((await error(res)).code).toBe('invalid_input');
  });

  it('answers 400 for malformed ids and 404 for unknown ones', async () => {
    expect((await call('GET', '/workouts/nope')).status).toBe(400);
    expect((await call('PATCH', `/sets/${randomUUID()}`, { reps: 1 })).status).toBe(404);
  });
});

describe('PUT /api/workouts/:id/exercise-order', () => {
  it('answers the workout in its new order', async () => {
    const { workoutId, weId } = await startedWorkoutWithExercise();
    const exerciseId = randomUUID();
    const second = randomUUID();
    await call('POST', '/exercises', { id: exerciseId, name: 'Row' });
    await call('POST', `/workouts/${workoutId}/exercises`, { id: second, exerciseId });

    const res = await call('PUT', `/workouts/${workoutId}/exercise-order`, {
      ids: [second, weId],
    });

    expect(res.status).toBe(200);
    const workout = workoutDetailSchema.parse(await res.json());
    expect(workout.exercises.map((e) => e.id)).toEqual([second, weId]);
  });

  it('answers 400 for a repeated id', async () => {
    const { workoutId, weId } = await startedWorkoutWithExercise();

    const res = await call('PUT', `/workouts/${workoutId}/exercise-order`, { ids: [weId, weId] });

    expect(res.status).toBe(400);
    expect((await error(res)).code).toBe('invalid_input');
  });

  it('answers 404 for an unknown workout', async () => {
    const res = await call('PUT', `/workouts/${randomUUID()}/exercise-order`, {
      ids: [randomUUID()],
    });

    expect(res.status).toBe(404);
    expect((await error(res)).message).toContain('Workout');
  });
});

describe('a planned workout over HTTP', () => {
  it('is started from a routine, with planned sets per exercise', async () => {
    const id = randomUUID();
    const exerciseId = randomUUID();
    const routineId = randomUUID();
    await call('POST', '/exercises', { id: exerciseId, name: 'Bench press' });
    await call('POST', '/routines', { id: routineId, name: 'Push day' });

    const started = await call('POST', '/workouts', {
      id,
      startedAt: '2026-11-24T08:00:00.000Z',
      timezone: 'Europe/Amsterdam',
      routine: { id: routineId, name: 'Push day' },
    });
    expect(started.status).toBe(201);
    const plannedSets = [{ id: randomUUID(), weightKg: null, reps: 8, rir: 2 }];
    const body = { id: randomUUID(), exerciseId, plannedSets };
    expect((await call('POST', `/workouts/${id}/exercises`, body)).status).toBe(201);
    expect((await call('POST', `/workouts/${id}/exercises`, body)).status).toBe(200);

    const workout = workoutDetailSchema.parse(await (await call('GET', `/workouts/${id}`)).json());
    expect(workout.routine).toEqual({ id: routineId, name: 'Push day' });
    expect(workout.exercises.map((e) => e.plannedSets)).toEqual([plannedSets]);
  });

  it('refuses an empty plan', async () => {
    const { workoutId } = await startedWorkoutWithExercise();

    const res = await call('POST', `/workouts/${workoutId}/exercises`, {
      id: randomUUID(),
      exerciseId: randomUUID(),
      plannedSets: [],
    });

    expect(res.status).toBe(400);
  });
});
