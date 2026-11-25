import { z } from 'zod';
import { timezoneSchema } from './timezone.ts';

/** What the totals on the Progress tab cover (Future 8). `days30`: the last 30 days. */
export const totalsPeriodSchema = z.enum(['all', 'year', 'month', 'days30']);

export type TotalsPeriod = z.infer<typeof totalsPeriodSchema>;

/**
 * The user's display choices (Future 2), saved per user. Weights are always stored in kg and
 * effort as RPE; these only change what the screens show and take.
 */
export const settingsSchema = z.object({
  weightUnit: z.enum(['kg', 'lb']),
  /** RIR = 10 − RPE (Zourdos et al. 2016, J Strength Cond Res 30(1):267–275). */
  effortUnit: z.enum(['rir', 'rpe']),
  theme: z.enum(['dark', 'light']),
  language: z.enum(['en', 'nl']),
  /**
   * The device's IANA timezone, saved automatically (Future 3); null until one is known. Absent
   * in settings saved before it existed, which read as null.
   */
  timezone: timezoneSchema.nullable().default(null),
  /** Absent in settings saved before it existed, which read as all time. */
  totalsPeriod: totalsPeriodSchema.default('all'),
});

/** A change to one or more settings; unknown fields are refused. The timezone can't be cleared. */
export const settingsPatchSchema = settingsSchema
  // Without their defaults, which a change of something else would take along.
  .omit({ timezone: true, totalsPeriod: true })
  .extend({ timezone: timezoneSchema, totalsPeriod: totalsPeriodSchema })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, 'Change at least one setting.');

export type Settings = z.infer<typeof settingsSchema>;
export type SettingsPatch = z.infer<typeof settingsPatchSchema>;
export type EffortUnit = Settings['effortUnit'];
export type Theme = Settings['theme'];
export type Language = Settings['language'];

export const DEFAULT_SETTINGS: Settings = {
  weightUnit: 'kg',
  effortUnit: 'rir',
  theme: 'dark',
  language: 'en',
  timezone: null,
  totalsPeriod: 'all',
};

/** The settings with a change applied; fields the change leaves out (or undefined) stay. */
export function applySettingsPatch(settings: Settings, patch: SettingsPatch): Settings {
  return {
    weightUnit: patch.weightUnit ?? settings.weightUnit,
    effortUnit: patch.effortUnit ?? settings.effortUnit,
    theme: patch.theme ?? settings.theme,
    language: patch.language ?? settings.language,
    timezone: patch.timezone ?? settings.timezone,
    totalsPeriod: patch.totalsPeriod ?? settings.totalsPeriod,
  };
}
