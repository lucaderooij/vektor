import { Hono } from 'hono';
import {
  addWorkoutExerciseSchema,
  createSetSchema,
  finishWorkoutSchema,
  orderExercisesSchema,
  startWorkoutSchema,
  updateSetSchema,
} from '../../../shared/workouts.ts';
import type { Db } from '../../db/types.ts';
import { readId, readJson, type ApiEnv } from '../../http.ts';
import { ApiProblem } from '../../problem.ts';
import {
  listCompletedSince,
  listCompletedWorkouts,
  listWorkoutTotals,
  parseFrom,
} from './history.ts';
import { listLastTimes } from './last-times.ts';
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

/** /api/workouts */
export function workoutRoutes(db: Db): Hono<ApiEnv> {
  const routes = new Hono<ApiEnv>();

  routes.post('/', async (c) => {
    const input = await readJson(c, startWorkoutSchema);
    const { workout, created } = await startWorkout(db, c.var.userId, input);
    return c.json(workout, created ? 201 : 200);
  });

  routes.get('/', async (c) => {
    if (c.req.query('status') !== 'completed') {
      throw new ApiProblem(400, 'invalid_input', 'Only status=completed can be listed.');
    }
    return c.json(await listCompletedWorkouts(db, c.var.userId, c.req.query('cursor') ?? null));
  });

  routes.get('/active', async (c) => c.json({ workout: await getActiveWorkout(db, c.var.userId) }));

  routes.get('/recent', async (c) => {
    const from = parseFrom(c.req.query('from'));
    return c.json({ workouts: await listCompletedSince(db, c.var.userId, from) });
  });

  routes.get('/totals', async (c) =>
    c.json({ workouts: await listWorkoutTotals(db, c.var.userId) }),
  );

  routes.get('/last-times', async (c) =>
    c.json({ lastTimes: await listLastTimes(db, c.var.userId) }),
  );

  routes.get('/:id', async (c) => c.json(await getWorkout(db, c.var.userId, readId(c))));

  routes.patch('/:id', async (c) => {
    const id = readId(c);
    const { endedAt } = await readJson(c, finishWorkoutSchema);
    return c.json(await finishWorkout(db, c.var.userId, id, endedAt));
  });

  routes.delete('/:id', async (c) => {
    await deleteWorkout(db, c.var.userId, readId(c));
    return c.body(null, 204);
  });

  routes.post('/:id/exercises', async (c) => {
    const workoutId = readId(c);
    const input = await readJson(c, addWorkoutExerciseSchema);
    const { workoutExercise, created } = await addWorkoutExercise(
      db,
      c.var.userId,
      workoutId,
      input,
    );
    return c.json(workoutExercise, created ? 201 : 200);
  });

  routes.delete('/:id/exercises/:weId', async (c) => {
    await removeWorkoutExercise(db, c.var.userId, readId(c), readId(c, 'weId'));
    return c.body(null, 204);
  });

  routes.put('/:id/exercise-order', async (c) => {
    const workoutId = readId(c);
    const { ids } = await readJson(c, orderExercisesSchema);
    return c.json(await orderWorkoutExercises(db, c.var.userId, workoutId, ids));
  });

  return routes;
}

/** /api/workout-exercises */
export function workoutExerciseRoutes(db: Db): Hono<ApiEnv> {
  const routes = new Hono<ApiEnv>();

  routes.post('/:id/sets', async (c) => {
    const workoutExerciseId = readId(c);
    const input = await readJson(c, createSetSchema);
    const { set, created } = await addSet(db, c.var.userId, workoutExerciseId, input);
    return c.json(set, created ? 201 : 200);
  });

  return routes;
}

/** /api/sets */
export function setRoutes(db: Db): Hono<ApiEnv> {
  const routes = new Hono<ApiEnv>();

  routes.patch('/:id', async (c) => {
    const id = readId(c);
    const input = await readJson(c, updateSetSchema);
    return c.json(await updateSet(db, c.var.userId, id, input));
  });

  routes.delete('/:id', async (c) => {
    await deleteSet(db, c.var.userId, readId(c));
    return c.body(null, 204);
  });

  return routes;
}
