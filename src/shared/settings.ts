import { z } from 'zod';
import { timezoneSchema } from './timezone.ts';

/** What the totals on the Progress tab cover (Future 8). `days30`: the last 30 days. */
export const totalsPeriodSchema = z.enum(['all', 'year', 'month', 'days30']);

export type TotalsPeriod = z.infer<typeof totalsPeriodSchema>;

/*
 * The body profile (Future 11a). Anything that needs a sex is hidden while it is `unstated`
 * (the owner, 2026-11-26).
 */
export const sexSchema = z.enum(['female', 'male', 'unstated']);

export const HEIGHT_CM = { min: 100, max: 250 } as const;
export const REMINDER_DAYS = { min: 1, max: 90 } as const;
export const FIRST_BIRTH_DATE = '1900-01-01';

/** A day on the user's clock. Not after tomorrow in UTC: no timezone is further ahead. */
export const pastDateSchema = z.iso
  .date()
  .refine((date) => date >= FIRST_BIRTH_DATE, 'Too early.')
  .refine(
    (date) => date <= new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
    'In the future.',
  );

const heightSchema = z
  .number()
  .min(HEIGHT_CM.min)
  .max(HEIGHT_CM.max)
  .refine((cm) => Math.abs(cm * 100 - Math.round(cm * 100)) < 1e-6, 'At most 2 decimals.');

/** A reminder to add a body entry: on or off, every 1–90 days. */
export const reminderSchema = z.object({
  on: z.boolean(),
  days: z.number().int().min(REMINDER_DAYS.min).max(REMINDER_DAYS.max),
});

/**
 * When a reminder asks (Future 11a-2): on opening the app, on opening it before 12:00, as a started
 * workout opens, or on Home after finishing one.
 */
export const REMINDER_MOMENTS = ['open', 'morning', 'workoutStart', 'workoutEnd'] as const;
export const reminderMomentSchema = z.enum(REMINDER_MOMENTS);

/** Weekly on a weekday, ISO: 1 = Monday … 7 = Sunday. Null: every N days. */
const weekdaySchema = z.number().int().min(1).max(7);

export type Sex = z.infer<typeof sexSchema>;
export type ReminderMoment = z.infer<typeof reminderMomentSchema>;
export type Reminder = z.infer<typeof reminderSchema>;

// Fields added after Future 2, without defaults: what a change may hold.
const addedFields = {
  /** The device's IANA timezone, saved automatically (Future 3). */
  timezone: timezoneSchema,
  totalsPeriod: totalsPeriodSchema,
  sex: sexSchema,
  heightCm: heightSchema.nullable(),
  birthDate: pastDateSchema.nullable(),
  weightReminder: reminderSchema,
  bodyFatReminder: reminderSchema,
  /** The day a reminder was last skipped: it waits its interval from then. */
  weightReminderSkippedOn: pastDateSchema.nullable(),
  bodyFatReminderSkippedOn: pastDateSchema.nullable(),
  weightReminderMoment: reminderMomentSchema,
  bodyFatReminderMoment: reminderMomentSchema,
  weightReminderWeekday: weekdaySchema.nullable(),
  bodyFatReminderWeekday: weekdaySchema.nullable(),
};

/**
 * The user's display choices (Future 2) and body profile (Future 11a), saved per user. Weights are
 * always stored in kg and effort as RPE; these only change what the screens show and take.
 */
export const settingsSchema = z.object({
  weightUnit: z.enum(['kg', 'lb']),
  /** RIR = 10 − RPE (Zourdos et al. 2016, J Strength Cond Res 30(1):267–275). */
  effortUnit: z.enum(['rir', 'rpe']),
  theme: z.enum(['dark', 'light']),
  language: z.enum(['en', 'nl']),
  // Absent in settings saved before each existed, which read as these defaults.
  /** Null until one is known. */
  timezone: timezoneSchema.nullable().default(null),
  totalsPeriod: totalsPeriodSchema.default('all'),
  sex: sexSchema.default('unstated'),
  heightCm: addedFields.heightCm.default(null),
  birthDate: addedFields.birthDate.default(null),
  weightReminder: reminderSchema.default({ on: false, days: 7 }),
  bodyFatReminder: reminderSchema.default({ on: false, days: 30 }),
  weightReminderSkippedOn: addedFields.weightReminderSkippedOn.default(null),
  bodyFatReminderSkippedOn: addedFields.bodyFatReminderSkippedOn.default(null),
  weightReminderMoment: reminderMomentSchema.default('open'),
  bodyFatReminderMoment: reminderMomentSchema.default('open'),
  weightReminderWeekday: addedFields.weightReminderWeekday.default(null),
  bodyFatReminderWeekday: addedFields.bodyFatReminderWeekday.default(null),
});

/**
 * A change to one or more settings; unknown fields are refused. The timezone can't be cleared;
 * height, birth date and the skip days are cleared with null.
 */
export const settingsPatchSchema = settingsSchema
  // Without their defaults, which a change of something else would take along.
  .omit({
    timezone: true,
    totalsPeriod: true,
    sex: true,
    heightCm: true,
    birthDate: true,
    weightReminder: true,
    bodyFatReminder: true,
    weightReminderSkippedOn: true,
    bodyFatReminderSkippedOn: true,
    weightReminderMoment: true,
    bodyFatReminderMoment: true,
    weightReminderWeekday: true,
    bodyFatReminderWeekday: true,
  })
  .extend(addedFields)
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
  sex: 'unstated',
  heightCm: null,
  birthDate: null,
  weightReminder: { on: false, days: 7 },
  bodyFatReminder: { on: false, days: 30 },
  weightReminderSkippedOn: null,
  bodyFatReminderSkippedOn: null,
  weightReminderMoment: 'open',
  bodyFatReminderMoment: 'open',
  weightReminderWeekday: null,
  bodyFatReminderWeekday: null,
};

/**
 * The settings with a change applied. A field the change leaves out (or undefined) stays; null
 * clears one that can be empty.
 */
export function applySettingsPatch(settings: Settings, patch: SettingsPatch): Settings {
  const result = { ...settings };
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    const value = patch[key];
    if (value !== undefined) (result as Record<keyof Settings, unknown>)[key] = value;
  }
  return result;
}
