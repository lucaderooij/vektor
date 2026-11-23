import { z } from 'zod';
import { timezoneSchema } from './timezone.ts';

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
});

/** A change to one or more settings; unknown fields are refused. The timezone can't be cleared. */
export const settingsPatchSchema = settingsSchema
  .omit({ timezone: true })
  .extend({ timezone: timezoneSchema })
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
};

/** The settings with a change applied; fields the change leaves out (or undefined) stay. */
export function applySettingsPatch(settings: Settings, patch: SettingsPatch): Settings {
  return {
    weightUnit: patch.weightUnit ?? settings.weightUnit,
    effortUnit: patch.effortUnit ?? settings.effortUnit,
    theme: patch.theme ?? settings.theme,
    language: patch.language ?? settings.language,
    // `?? null`: cached settings from before the timezone existed have none.
    timezone: patch.timezone ?? settings.timezone ?? null,
  };
}
