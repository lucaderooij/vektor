import { Hono } from 'hono';
import { createBodyEntrySchema, updateBodyEntrySchema } from '../../../shared/body.ts';
import type { Db } from '../../db/types.ts';
import { readId, readJson, type ApiEnv } from '../../http.ts';
import { createBodyEntry, deleteBodyEntry, listBodyEntries, updateBodyEntry } from './service.ts';

/** /api/body-entries: weigh-ins and body fat (Future 11a). */
export function bodyEntryRoutes(db: Db): Hono<ApiEnv> {
  const routes = new Hono<ApiEnv>();

  routes.get('/', async (c) => c.json({ entries: await listBodyEntries(db, c.var.userId) }));

  routes.post('/', async (c) => {
    const input = await readJson(c, createBodyEntrySchema);
    const { entry, created } = await createBodyEntry(db, c.var.userId, input);
    return c.json(entry, created ? 201 : 200);
  });

  routes.patch('/:id', async (c) => {
    const id = readId(c);
    const patch = await readJson(c, updateBodyEntrySchema);
    return c.json(await updateBodyEntry(db, c.var.userId, id, patch));
  });

  routes.delete('/:id', async (c) => {
    await deleteBodyEntry(db, c.var.userId, readId(c));
    return c.body(null, 204);
  });

  return routes;
}
