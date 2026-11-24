import { addDays, localDateSchema } from '../../../shared/schedule.ts';
import type { TotalsPeriod } from '../../../shared/settings.ts';
import type { WorkoutTotals } from '../../../shared/workouts.ts';
import { displayLocale, workoutDay, workoutMinutes } from '../workouts/format.ts';

/*
 * The totals on the Progress tab and the totals page (Future 8): exactly what History's workouts
 * add up to. Days are calendar dates, "YYYY-MM-DD".
 */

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

export interface Totals {
  minutes: number;
  workouts: number;
  volumeKg: number;
  /** Per workout; null without workouts. */
  averageKg: number | null;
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

/** The workouts of a span added up, each on its own date. */
export function totalsIn({ from, to }: Span, workouts: WorkoutTotals[]): Totals {
  const within = workouts.filter((w) => {
    const day = workoutDay(w);
    return (from === null || day >= from) && (to === null || day <= to);
  });
  const volumeKg = within.reduce((sum, w) => sum + w.volumeKg, 0);
  return {
    minutes: within.reduce((sum, w) => sum + workoutMinutes(w.startedAt, w.endedAt), 0),
    workouts: within.length,
    volumeKg,
    averageKg: within.length === 0 ? null : volumeKg / within.length,
  };
}

/** The earliest day with a workout. */
export function firstDay(workouts: WorkoutTotals[]): string | null {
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
