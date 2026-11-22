import type { WorkoutSet } from '../../../shared/workouts.ts';
import { formatNumber } from '../../components/stepper-math.ts';
import { repsOptions, rirOptions, weightOptions } from './steppers.ts';

export const formatWeight = (kg: number) => formatNumber(kg, weightOptions);
export const formatReps = (reps: number) => formatNumber(reps, repsOptions);
export const formatRir = (rir: number) => formatNumber(rir, rirOptions);

/** Catalogue letter for the n-th exercise: A, B, C … Z, then 27, 28 … */
export function exerciseLetter(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
}

/** The heaviest set, then the most reps at that weight, as "82.5 × 6". */
export function topSet(sets: WorkoutSet[]): string | null {
  const top = sets.reduce<WorkoutSet | null>(
    (best, s) =>
      best === null ||
      s.weightKg > best.weightKg ||
      (s.weightKg === best.weightKg && s.reps > best.reps)
        ? s
        : best,
    null,
  );
  return top === null ? null : `${formatWeight(top.weightKg)} × ${formatReps(top.reps)}`;
}

/**
 * The locale for dates and times: English uses British conventions (22 Nov, 16:04), which suit
 * the owner (Netherlands, metric) better than the US default.
 */
export function displayLocale(language: string): string {
  return language === 'en' ? 'en-GB' : language;
}

const yearIn = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en', { year: 'numeric', timeZone }).format(date);

/**
 * The workout's date in its own timezone, e.g. "Sat 22 Nov"; the year is added when it is not
 * this year ("Sat 22 Nov 2025"), so paged history never looks like this year's.
 */
export function workoutDate(
  startedAt: string,
  timezone: string,
  language: string,
  now: Date = new Date(),
): string {
  const date = new Date(startedAt);
  const otherYear = yearIn(date, timezone) !== yearIn(now, timezone);
  return new Intl.DateTimeFormat(displayLocale(language), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(otherYear ? { year: 'numeric' } : {}),
    timeZone: timezone,
  }).format(date);
}

/** The start time in the workout's timezone, e.g. "16:04". */
export function workoutTime(startedAt: string, timezone: string, language: string): string {
  return new Intl.DateTimeFormat(displayLocale(language), {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timezone,
  }).format(new Date(startedAt));
}

/** "52 min" or "1 h 05 min" between two instants. */
export function workoutDuration(
  startedAt: string,
  endedAt: string,
  t: (key: 'workout.elapsed' | 'workout.elapsedLong', options: Record<string, number>) => string,
): string {
  const minutes = Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60_000));
  return minutes < 60
    ? t('workout.elapsed', { minutes })
    : t('workout.elapsedLong', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}
