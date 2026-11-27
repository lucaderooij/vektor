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
type SettingsValues = Omit<typeof userSettings.$inferInsert, 'userId'>;

function toSettings(row: SettingsRow): Settings {
  return {
    weightUnit: row.weightUnit,
    effortUnit: row.effortUnit,
    theme: row.theme,
    language: row.language,
    timezone: row.timezone,
    totalsPeriod: row.totalsPeriod,
    sex: row.sex,
    heightCm: row.heightCm === null ? null : Number(row.heightCm),
    birthDate: row.birthDate,
    weightReminder: { on: row.weightReminderOn, days: row.weightReminderDays },
    bodyFatReminder: { on: row.bodyFatReminderOn, days: row.bodyFatReminderDays },
    weightReminderSkippedOn: row.weightReminderSkippedOn,
    bodyFatReminderSkippedOn: row.bodyFatReminderSkippedOn,
    weightReminderMoment: row.weightReminderMoment,
    bodyFatReminderMoment: row.bodyFatReminderMoment,
    weightReminderWeekday: row.weightReminderWeekday,
    bodyFatReminderWeekday: row.bodyFatReminderWeekday,
  };
}

/** The columns a change sets; those it leaves out stay. */
function toValues(patch: SettingsPatch | Settings): SettingsValues {
  const { heightCm, weightReminder, bodyFatReminder, ...plain } = patch;
  return {
    ...plain,
    ...(heightCm === undefined ? {} : { heightCm: heightCm === null ? null : String(heightCm) }),
    ...(weightReminder === undefined
      ? {}
      : { weightReminderOn: weightReminder.on, weightReminderDays: weightReminder.days }),
    ...(bodyFatReminder === undefined
      ? {}
      : { bodyFatReminderOn: bodyFatReminder.on, bodyFatReminderDays: bodyFatReminder.days }),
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
  const all = applySettingsPatch(DEFAULT_SETTINGS, patch);
  const [row] = await db
    .insert(userSettings)
    .values({ userId, ...toValues(all) })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { ...toValues(patch), updatedAt: new Date() },
    })
    .returning();
  if (!row) throw new Error('Saving settings returned no row.');
  return toSettings(row);
}
