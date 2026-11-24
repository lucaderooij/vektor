import { z } from 'zod';
import { totalsPeriodSchema } from '../../../shared/settings.ts';
import type { WorkoutRow } from '../../../shared/workouts.ts';
import { workoutMinutes } from './format.ts';
import { isWithin, rangeProblem, spanOf, type DateRange, type Span } from './period.ts';

/*
 * Sorting and filtering on the History page. What is chosen is in the page's address, so it is
 * kept when a workout is opened and left again.
 */

export const SORTS = ['newest', 'oldest', 'longest', 'volume'] as const;
export type Sort = (typeof SORTS)[number];

const text = z.string().optional().catch(undefined);

/** The address's search; whatever means nothing is ignored. Absent: newest first, everything. */
export const historySearchSchema = z.object({
  sort: z.enum(SORTS).optional().catch(undefined),
  period: totalsPeriodSchema.or(z.literal('range')).optional().catch(undefined),
  from: text,
  to: text,
  routine: text,
  exercise: text,
  /** The filters are open. */
  open: z.literal(true).optional().catch(undefined),
  /** How many workouts are shown, after "Show more". */
  show: z.int().positive().optional().catch(undefined),
});

export type HistorySearch = z.infer<typeof historySearchSchema>;

export interface Filter {
  /** Null: a range that isn't valid, which nothing is in. */
  span: Span | null;
  /** A `routineKey`. */
  routine?: string | undefined;
  exercise?: string | undefined;
}

interface Named {
  id: string;
  name: string;
}

/** The free-form workouts' `routineKey`. */
export const FREE_FORM = 'free';

/** The range as it is entered so far. */
export const rangeIn = ({ from = '', to = '' }: HistorySearch): DateRange => ({ from, to });

/** The days that are searched; null: a range that isn't valid. */
export function spanFor(search: HistorySearch, today: string): Span | null {
  if (search.period !== 'range') return spanOf(search.period ?? 'all', today);
  const range = rangeIn(search);
  return rangeProblem(range) === null ? range : null;
}

/**
 * What a workout's routine is filtered by: the routine while it exists, whatever its name was then;
 * the name of one that is gone.
 */
export function routineKey(
  { routineId, routineName }: Pick<WorkoutRow, 'routineId' | 'routineName'>,
  routines: Named[] | undefined,
): string {
  if (routineName === null) return FREE_FORM;
  const exists =
    routineId !== null && (routines === undefined || routines.some((r) => r.id === routineId));
  return exists ? `id:${routineId}` : `name:${routineName}`;
}

/** The workouts that pass every filter. */
export function filterRows(
  rows: WorkoutRow[],
  { span, routine, exercise }: Filter,
  routines: Named[] | undefined,
): WorkoutRow[] {
  if (span === null) return [];
  return rows.filter(
    (row) =>
      isWithin(row, span) &&
      (routine === undefined || routineKey(row, routines) === routine) &&
      (exercise === undefined || row.exerciseIds.includes(exercise)),
  );
}

const newestFirst = (a: WorkoutRow, b: WorkoutRow) =>
  Date.parse(b.startedAt) - Date.parse(a.startedAt) || (a.id < b.id ? 1 : -1);

const minutes = (row: WorkoutRow) => workoutMinutes(row.startedAt, row.endedAt);

const compare: Record<Sort, (a: WorkoutRow, b: WorkoutRow) => number> = {
  newest: newestFirst,
  oldest: (a, b) => newestFirst(b, a),
  longest: (a, b) => minutes(b) - minutes(a) || newestFirst(a, b),
  volume: (a, b) => b.volumeKg - a.volumeKg || newestFirst(a, b),
};

/** The workouts in order; equal ones newest first. */
export const sortRows = (rows: WorkoutRow[], sort: Sort): WorkoutRow[] =>
  [...rows].sort(compare[sort]);

export interface RoutineOption {
  key: string;
  name: string;
  gone: boolean;
}

/** The routines that workouts were started from, by name; free-form isn't one. */
export function routineOptions(rows: WorkoutRow[], routines: Named[] | undefined): RoutineOption[] {
  const options = new Map<string, RoutineOption>();
  for (const row of [...rows].sort(newestFirst)) {
    const key = routineKey(row, routines);
    if (row.routineName === null || options.has(key)) continue;
    const name = routines?.find((r) => r.id === row.routineId)?.name ?? row.routineName;
    options.set(key, { key, name, gone: key.startsWith('name:') });
  }
  return [...options.values()].sort(
    (a, b) =>
      a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || Number(a.gone) - Number(b.gone),
  );
}

/** The exercises that have sets in a workout, in the order of the list. */
export function exerciseOptions<T extends Named>(rows: WorkoutRow[], exercises: T[] = []): T[] {
  const done = new Set(rows.flatMap((row) => row.exerciseIds));
  return exercises.filter(({ id }) => done.has(id));
}
