import type { WorkoutTotals } from '../../../shared/workouts.ts';
import { displayLocale, workoutDay, workoutMinutes } from '../workouts/format.ts';

/*
 * The totals on the Progress tab (Future 8): exactly what History's workouts add up to.
 */

export type Period = 'all' | 'year' | 'month';

export interface Totals {
  minutes: number;
  workouts: number;
  volumeKg: number;
}

/** How much of a date ("YYYY-MM-DD") the days of a period share. */
const SHARED: Record<Period, number> = { all: 0, year: 4, month: 7 };

/** All time, or the year or month today is in, by each workout's own date. */
export function totalsIn(period: Period, today: string, workouts: WorkoutTotals[]): Totals {
  const start = today.slice(0, SHARED[period]);
  const within = workouts.filter((w) => workoutDay(w).startsWith(start));
  return {
    minutes: within.reduce((sum, w) => sum + workoutMinutes(w.startedAt, w.endedAt), 0),
    workouts: within.length,
    volumeKg: within.reduce((sum, w) => sum + w.volumeKg, 0),
  };
}

/** The earliest day with a workout. */
export function firstDay(workouts: WorkoutTotals[]): string | null {
  return workouts
    .map(workoutDay)
    .reduce<string | null>((first, day) => (first === null || day < first ? day : first), null);
}

const format = (date: string, language: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(displayLocale(language), { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** The month of a date, e.g. "November 2026". */
export const monthText = (date: string, language: string) =>
  format(date, language, { month: 'long', year: 'numeric' });

/** A date with its year, e.g. "22 November 2025". */
export const dateText = (date: string, language: string) =>
  format(date, language, { day: 'numeric', month: 'long', year: 'numeric' });
