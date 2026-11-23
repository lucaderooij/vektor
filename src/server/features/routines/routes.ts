import { Hono } from 'hono';
import {
  addRoutineExerciseSchema,
  createRoutineSchema,
  updateRoutineExerciseSchema,
  updateRoutineSchema,
} from '../../../shared/routines.ts';
import { orderExercisesSchema } from '../../../shared/workouts.ts';
import type { Db } from '../../db/types.ts';
import { readId, readJson, type ApiEnv } from '../../http.ts';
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

/** /api/routines */
export function routineRoutes(db: Db): Hono<ApiEnv> {
  const routes = new Hono<ApiEnv>();

  routes.get('/', async (c) => c.json({ routines: await listRoutines(db, c.var.userId) }));

  routes.post('/', async (c) => {
    const input = await readJson(c, createRoutineSchema);
    const { routine, created } = await createRoutine(db, c.var.userId, input);
    return c.json(routine, created ? 201 : 200);
  });

  routes.patch('/:id', async (c) => {
    const id = readId(c);
    const patch = await readJson(c, updateRoutineSchema);
    return c.json(await updateRoutine(db, c.var.userId, id, patch));
  });

  routes.delete('/:id', async (c) => {
    await deleteRoutine(db, c.var.userId, readId(c));
    return c.body(null, 204);
  });

  routes.post('/:id/exercises', async (c) => {
    const routineId = readId(c);
    const input = await readJson(c, addRoutineExerciseSchema);
    const { routineExercise, created } = await addRoutineExercise(
      db,
      c.var.userId,
      routineId,
      input,
    );
    return c.json(routineExercise, created ? 201 : 200);
  });

  routes.patch('/:id/exercises/:reId', async (c) => {
    const routineId = readId(c);
    const id = readId(c, 'reId');
    const { sets } = await readJson(c, updateRoutineExerciseSchema);
    return c.json(await setPlannedSets(db, c.var.userId, routineId, id, sets));
  });

  routes.delete('/:id/exercises/:reId', async (c) => {
    await removeRoutineExercise(db, c.var.userId, readId(c), readId(c, 'reId'));
    return c.body(null, 204);
  });

  routes.put('/:id/exercise-order', async (c) => {
    const routineId = readId(c);
    const { ids } = await readJson(c, orderExercisesSchema);
    return c.json(await orderRoutineExercises(db, c.var.userId, routineId, ids));
  });

  return routes;
}
