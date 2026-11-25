import { z } from 'zod';

/*
 * When a routine recurs (Future 5). Dates are calendar days, "YYYY-MM-DD", on the user's clock;
 * they are counted as whole days, so daylight saving never shifts one.
 */

const FIRST_DATE = '2000-01-01';
const LAST_DATE = '2100-12-31';

export const localDateSchema = z.iso
  .date()
  .refine((date) => date >= FIRST_DATE && date <= LAST_DATE, 'Out of range.');

export const MAX_INTERVAL_DAYS = 365;

export const scheduleSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('none') }),
  z.strictObject({
    kind: z.literal('weekdays'),
    /** ISO weekdays: 1 = Monday … 7 = Sunday. */
    days: z
      .array(z.number().int().min(1).max(7))
      .min(1)
      .refine((days) => new Set(days).size === days.length)
      .transform((days) => [...days].sort((a, b) => a - b)),
  }),
  z.strictObject({
    kind: z.literal('interval'),
    everyDays: z.number().int().min(1).max(MAX_INTERVAL_DAYS),
    /** The first day; never before it. */
    startDate: localDateSchema,
  }),
]);

export type Schedule = z.infer<typeof scheduleSchema>;

export const NO_SCHEDULE: Schedule = { kind: 'none' };

const DAY_MS = 24 * 60 * 60 * 1000;

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
const fromDayNumber = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

// Making one takes far longer than using it, and the totals date every workout.
const dateFormats = new Map<string, Intl.DateTimeFormat>();

function dateFormat(timezone: string): Intl.DateTimeFormat {
  const made = dateFormats.get(timezone);
  if (made) return made;
  const format = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  dateFormats.set(timezone, format);
  return format;
}

/** The calendar date on the clock in a timezone. */
export function localDateIn(at: Date, timezone: string): string {
  const parts = dateFormat(timezone).formatToParts(at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

export function addDays(date: string, days: number): string {
  return fromDayNumber(dayNumber(date) + days);
}

export function occursOn(schedule: Schedule, date: string): boolean {
  return nextOccurrence(schedule, date) === date;
}

/** The first day it occurs, from `from` (which counts) on; null when it doesn't recur. */
export function nextOccurrence(schedule: Schedule, from: string): string | null {
  switch (schedule.kind) {
    case 'none':
      return null;
    case 'weekdays': {
      const today = isoWeekday(from);
      const wait = Math.min(...schedule.days.map((day) => (day - today + 7) % 7));
      return addDays(from, wait);
    }
    case 'interval': {
      const passed = dayNumber(from) - dayNumber(schedule.startDate);
      if (passed <= 0) return schedule.startDate;
      const steps = Math.ceil(passed / schedule.everyDays);
      return addDays(schedule.startDate, steps * schedule.everyDays);
    }
  }
}
