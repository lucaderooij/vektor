import { z } from 'zod';
import { addDays } from './schedule.ts';
import { pastDateSchema, type Settings } from './settings.ts';

/*
 * The body profile's dated entries (Future 11a): weigh-ins and body fat, one per kind per day.
 * Weights are kg with 4 decimals, as set weights.
 */

export const bodyKindSchema = z.enum(['weight', 'bodyFat']);

export type BodyKind = z.infer<typeof bodyKindSchema>;

export const BODY_RANGES: Record<BodyKind, { min: number; max: number; decimals: number }> = {
  weight: { min: 20, max: 400, decimals: 4 },
  bodyFat: { min: 2, max: 70, decimals: 1 },
};

const inRange = (kind: BodyKind, value: number) => {
  const { min, max, decimals } = BODY_RANGES[kind];
  const factor = 10 ** decimals;
  return (
    value >= min && value <= max && Math.abs(value * factor - Math.round(value * factor)) < 1e-6
  );
};

export const bodyEntrySchema = z.object({
  id: z.uuid(),
  kind: bodyKindSchema,
  /** The day on the user's clock. */
  measuredOn: z.iso.date(),
  value: z.number(),
  updatedAt: z.iso.datetime({ offset: true }),
});

/** Every entry of the user, oldest first. */
export const bodyEntriesSchema = z.object({ entries: z.array(bodyEntrySchema) });

export const createBodyEntrySchema = z
  .object({ id: z.uuid(), kind: bodyKindSchema, measuredOn: pastDateSchema, value: z.number() })
  .strict()
  .refine((entry) => inRange(entry.kind, entry.value), {
    message: 'Out of range.',
    path: ['value'],
  });

/** The value's range is checked against the entry's kind where the entry is known. */
export const updateBodyEntrySchema = z
  .object({ measuredOn: pastDateSchema, value: z.number() })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, 'Change the date or the value.');

export type BodyEntry = z.infer<typeof bodyEntrySchema>;
export type CreateBodyEntry = z.infer<typeof createBodyEntrySchema>;
export type UpdateBodyEntry = z.infer<typeof updateBodyEntrySchema>;

export function isValueInRange(kind: BodyKind, value: number): boolean {
  return inRange(kind, value);
}

/** The newest entry of a kind, or null. */
export function latestEntry(entries: BodyEntry[], kind: BodyKind): BodyEntry | null {
  let newest: BodyEntry | null = null;
  for (const entry of entries) {
    if (entry.kind === kind && (newest === null || entry.measuredOn > newest.measuredOn)) {
      newest = entry;
    }
  }
  return newest;
}

const REMINDERS = {
  weight: { reminder: 'weightReminder', skippedOn: 'weightReminderSkippedOn' },
  bodyFat: { reminder: 'bodyFatReminder', skippedOn: 'bodyFatReminderSkippedOn' },
} as const;

/** The settings' fields of a kind's reminder. */
export const reminderFields = (kind: BodyKind) => REMINDERS[kind];

/**
 * True when a kind's reminder is on and an entry is due today: none yet, or the interval has passed
 * since the later of the newest entry and the last skip.
 */
export function isReminderDue(
  kind: BodyKind,
  settings: Settings,
  entries: BodyEntry[],
  today: string,
): boolean {
  const { reminder, skippedOn } = REMINDERS[kind];
  const { on, days } = settings[reminder];
  if (!on) return false;
  const newest = latestEntry(entries, kind)?.measuredOn ?? null;
  const skipped = settings[skippedOn];
  const since = [newest, skipped]
    .filter((d) => d !== null)
    .sort()
    .at(-1);
  return since === undefined || today >= addDays(since, days);
}

/** Whole years from the birth date to `today`; a 29 February birthday is on 1 March otherwise. */
export function ageOn(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  const hadBirthday = tm > bm || (tm === bm && td >= bd);
  return ty - by - (hadBirthday ? 0 : 1);
}
