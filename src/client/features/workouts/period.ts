import type { TFunction } from 'i18next';
import { addDays, localDateSchema } from '../../../shared/schedule.ts';
import type { TotalsPeriod } from '../../../shared/settings.ts';
import { displayLocale, workoutDay } from './format.ts';

/*
 * The period the totals are of and History can be filtered by. Days are calendar dates,
 * "YYYY-MM-DD".
 */

interface Dated {
  startedAt: string;
  timezone: string;
}

/** The days from one until another, which both count; null: no end to it on that side. */
export interface Span {
  from: string | null;
  to: string | null;
}

/** A span the user chose the days of. */
export interface DateRange {
  from: string;
  to: string;
}

/** What a period covers today. */
export function spanOf(period: TotalsPeriod, today: string): Span {
  switch (period) {
    case 'all':
      return { from: null, to: null };
    case 'year':
      return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` };
    case 'month':
      // Dates are compared as text, so the 31st ends every month.
      return { from: `${today.slice(0, 7)}-01`, to: `${today.slice(0, 7)}-31` };
    case 'days30':
      // No end: a workout from where it is already tomorrow counts too.
      return { from: addDays(today, -29), to: null };
  }
}

/** Whether a workout, on its own date, is in a span. */
export function isWithin(workout: Dated, { from, to }: Span): boolean {
  const day = workoutDay(workout);
  return (from === null || day >= from) && (to === null || day <= to);
}

/** The earliest day with a workout. */
export function firstDay(workouts: Dated[]): string | null {
  return workouts
    .map(workoutDay)
    .reduce<string | null>((first, day) => (first === null || day < first ? day : first), null);
}

/** Why nothing can be added up in a range as it was entered. */
export function rangeProblem({ from, to }: DateRange): 'date' | 'order' | null {
  if (![from, to].every((date) => localDateSchema.safeParse(date).success)) return 'date';
  return from > to ? 'order' : null;
}

/** A period as a range until today, to start from; all time starts on the first workout's day. */
export function rangeFor(period: TotalsPeriod, today: string, first: string | null): DateRange {
  const from = spanOf(period, today).from ?? first ?? today;
  return { from: from < today ? from : today, to: today };
}

const formatter = (language: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(displayLocale(language), { ...options, timeZone: 'UTC' });

const atMidnight = (date: string) => new Date(`${date}T00:00:00Z`);

const FULL = { day: 'numeric', month: 'long', year: 'numeric' } as const;

/** The month of a date, e.g. "November 2026". */
export const monthText = (date: string, language: string) =>
  formatter(language, { month: 'long', year: 'numeric' }).format(atMidnight(date));

/** A date with its year, e.g. "22 November 2025". */
export const dateText = (date: string, language: string) =>
  formatter(language, FULL).format(atMidnight(date));

/** The days of a range, e.g. "1–24 November 2026". */
export const rangeText = ({ from, to }: DateRange, language: string) =>
  formatter(language, FULL).formatRange(atMidnight(from), atMidnight(to));

/** A period by name: "All time", "2026", "November 2026", "Last 30 days". */
export function periodName(
  period: TotalsPeriod,
  today: string,
  t: TFunction,
  language: string,
): string {
  switch (period) {
    case 'all':
      return t('progress.all');
    case 'year':
      return today.slice(0, 4);
    case 'month':
      return monthText(today, language);
    case 'days30':
      return t('progress.days30');
  }
}
