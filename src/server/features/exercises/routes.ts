import { Hono } from 'hono';
import { createExerciseSchema, renameExerciseSchema } from '../../../shared/exercises.ts';
import type { Db } from '../../db/types.ts';
import { readId, readJson, type ApiEnv } from '../../http.ts';
import { exerciseLoadSchema } from '../../../shared/load.ts';
import { addFavourite, removeFavourite } from './favourites.ts';
import { setLoad } from './loads.ts';
import { createExercise, deleteExercise, listExercises, renameExercise } from './service.ts';

export function exerciseRoutes(db: Db): Hono<ApiEnv> {
  const routes = new Hono<ApiEnv>();

  routes.get('/', async (c) => c.json({ exercises: await listExercises(db, c.var.userId) }));

  routes.post('/', async (c) => {
    const input = await readJson(c, createExerciseSchema);
    const { exercise, created } = await createExercise(db, c.var.userId, input);
    return c.json(exercise, created ? 201 : 200);
  });

  routes.patch('/:id', async (c) => {
    const id = readId(c);
    const { name } = await readJson(c, renameExerciseSchema);
    return c.json(await renameExercise(db, c.var.userId, id, name));
  });

  routes.put('/:id/favourite', async (c) => {
    await addFavourite(db, c.var.userId, readId(c));
    return c.body(null, 204);
  });

  routes.delete('/:id/favourite', async (c) => {
    await removeFavourite(db, c.var.userId, readId(c));
    return c.body(null, 204);
  });

  routes.put('/:id/load', async (c) => {
    const id = readId(c);
    await setLoad(db, c.var.userId, id, await readJson(c, exerciseLoadSchema));
    return c.body(null, 204);
  });

  routes.delete('/:id', async (c) => {
    await deleteExercise(db, c.var.userId, readId(c));
    return c.body(null, 204);
  });

  return routes;
}
