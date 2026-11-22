import { Hono } from 'hono';
import { settingsPatchSchema } from '../../../shared/settings.ts';
import type { Db } from '../../db/types.ts';
import { readJson, type ApiEnv } from '../../http.ts';
import { getSettings, updateSettings } from './service.ts';

export function settingsRoutes(db: Db): Hono<ApiEnv> {
  const routes = new Hono<ApiEnv>();

  routes.get('/', async (c) => c.json(await getSettings(db, c.var.userId)));

  routes.patch('/', async (c) => {
    const patch = await readJson(c, settingsPatchSchema);
    return c.json(await updateSettings(db, c.var.userId, patch));
  });

  return routes;
}
