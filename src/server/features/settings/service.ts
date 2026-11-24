import { eq } from 'drizzle-orm';
import {
  applySettingsPatch,
  DEFAULT_SETTINGS,
  type Settings,
  type SettingsPatch,
} from '../../../shared/settings.ts';
import { userSettings } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';

type SettingsRow = typeof userSettings.$inferSelect;

function toSettings(row: SettingsRow): Settings {
  return {
    weightUnit: row.weightUnit,
    effortUnit: row.effortUnit,
    theme: row.theme,
    language: row.language,
    timezone: row.timezone,
    totalsPeriod: row.totalsPeriod,
  };
}

/** The user's settings; the defaults while none are saved. */
export async function getSettings(db: Db, userId: string): Promise<Settings> {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
  return row ? toSettings(row) : DEFAULT_SETTINGS;
}

/** Saves the changed settings (assignments, so repeating a change is harmless). */
export async function updateSettings(
  db: Db,
  userId: string,
  patch: SettingsPatch,
): Promise<Settings> {
  const [row] = await db
    .insert(userSettings)
    .values({ userId, ...applySettingsPatch(DEFAULT_SETTINGS, patch) })
    .onConflictDoUpdate({ target: userSettings.userId, set: { ...patch, updatedAt: new Date() } })
    .returning();
  if (!row) throw new Error('Saving settings returned no row.');
  return toSettings(row);
}
