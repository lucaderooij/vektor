import type { TFunction } from 'i18next';
import { rpeToRir } from '../../../shared/effort.ts';
import { localDateIn } from '../../../shared/schedule.ts';
import type { EffortUnit } from '../../../shared/settings.ts';
import { isTimeZone } from '../../../shared/timezone.ts';
import { fromKg, type WeightUnit } from '../../../shared/units.ts';
import type { WorkoutSet, WorkoutSummary } from '../../../shared/workouts.ts';
import { formatNumber } from '../../components/stepper-math.ts';
import { effortOptions, repsOptions, weightOptions } from './steppers.ts';

/** A stored kg weight in the user's unit, to 2 decimals without trailing zeros. */
export const formatWeight = (kg: number, unit: WeightUnit) =>
  formatNumber(fromKg(kg, unit), weightOptions(unit));
export const formatReps = (reps: number) => formatNumber(reps, repsOptions);

/**
 * A whole number, its thousands apart by a space ("12 600"): a comma or a point would mean
 * something else in the other language.
 */
export const grouped = (value: number) => String(value).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

/** A volume in whole units. */
export const formatVolume = (kg: number, unit: WeightUnit) => grouped(Math.round(fromKg(kg, unit)));

/** A volume in whole units, from 100 000 in thousands: "103k". */
export function formatShortVolume(kg: number, unit: WeightUnit): string {
  const volume = Math.round(fromKg(kg, unit));
  return volume < 100_000 ? grouped(volume) : `${grouped(Math.round(volume / 1000))}k`;
}

/** Stored effort (as RIR) in the user's unit: RIR, or RPE = 10 − RIR. */
export const effortValue = (rir: number, unit: EffortUnit): number =>
  unit === 'rpe' ? 10 - rir : rir;
export const formatEffort = (rir: number, unit: EffortUnit) =>
  formatNumber(effortValue(rir, unit), effortOptions(unit).options);

/** The other way: a value shown in the user's unit back to RIR. */
export const effortToRir = (value: number, unit: EffortUnit): number =>
  unit === 'rpe' ? (rpeToRir(value) ?? 0) : value;

/** Catalogue letter for the n-th exercise: A, B, C … Z, then 27, 28 … */
export function exerciseLetter(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
}

/** The heaviest set, then the most reps at that weight, as "82.5 × 6" in the user's unit. */
export function topSet(sets: WorkoutSet[], unit: WeightUnit): string | null {
  const top = sets.reduce<WorkoutSet | null>(
    (best, s) =>
      best === null ||
      s.weightKg > best.weightKg ||
      (s.weightKg === best.weightKg && s.reps > best.reps)
        ? s
        : best,
    null,
  );
  return top === null ? null : `${formatWeight(top.weightKg, unit)} × ${formatReps(top.reps)}`;
}

/**
 * The locale for dates and times: English uses British conventions (22 Nov, 16:04), which suit
 * the owner (Netherlands, metric) better than the US default; Dutch uses the Netherlands'.
 */
export function displayLocale(language: string): string {
  if (language === 'en') return 'en-GB';
  if (language === 'nl') return 'nl-NL';
  return language;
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
  return dateIn(startedAt, timezone, language, now, { weekday: 'short' });
}

/** The same without the weekday: "22 Nov". */
export function shortDate(
  startedAt: string,
  timezone: string,
  language: string,
  now: Date = new Date(),
): string {
  return dateIn(startedAt, timezone, language, now, {});
}

function dateIn(
  startedAt: string,
  timezone: string,
  language: string,
  now: Date,
  options: Intl.DateTimeFormatOptions,
): string {
  const date = new Date(startedAt);
  const otherYear = yearIn(date, timezone) !== yearIn(now, timezone);
  return new Intl.DateTimeFormat(displayLocale(language), {
    ...options,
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

/** A workout's date in its own timezone, as History shows it. */
export function workoutDay(workout: { startedAt: string; timezone: string }): string {
  // An unknown timezone must not take the screen down.
  const timezone = isTimeZone(workout.timezone) ? workout.timezone : 'UTC';
  return localDateIn(new Date(workout.startedAt), timezone);
}

/** The whole minutes between two instants. */
export const workoutMinutes = (startedAt: string, endedAt: string) =>
  Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60_000));

/** "52 min" or "1 h 05 min" between two instants. */
export function workoutDuration(
  startedAt: string,
  endedAt: string,
  t: (key: 'workout.elapsed' | 'workout.elapsedLong', options: Record<string, number>) => string,
): string {
  const minutes = workoutMinutes(startedAt, endedAt);
  return minutes < 60
    ? t('workout.elapsed', { minutes })
    : t('workout.elapsedLong', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}

/** A completed workout in one line: "16:04 · 2 exercises · 5 sets · 58 min". */
export function workoutSummaryText(
  workout: WorkoutSummary,
  t: TFunction,
  language: string,
  withDuration = true,
): string {
  return [
    workoutTime(workout.startedAt, workout.timezone, language),
    t('history.exercises', { count: workout.exerciseCount }),
    t('history.sets', { count: workout.setCount }),
    ...(withDuration ? [workoutDuration(workout.startedAt, workout.endedAt, t)] : []),
  ].join(' · ');
}
