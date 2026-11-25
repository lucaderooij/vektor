import type { WorkoutRow } from '../../../shared/workouts.ts';
import { workoutMinutes } from '../workouts/format.ts';
import { isWithin, type Span } from '../workouts/period.ts';

/*
 * The totals on the Progress tab and the totals page (Future 8): exactly what History's workouts
 * add up to.
 */

export interface Totals {
  minutes: number;
  workouts: number;
  volumeKg: number;
  /** Per workout; null without workouts. */
  averageKg: number | null;
}

/** The workouts of a span added up, each on its own date. */
export function totalsIn(span: Span, workouts: WorkoutRow[]): Totals {
  const within = workouts.filter((w) => isWithin(w, span));
  const volumeKg = within.reduce((sum, w) => sum + w.volumeKg, 0);
  return {
    minutes: within.reduce((sum, w) => sum + workoutMinutes(w.startedAt, w.endedAt), 0),
    workouts: within.length,
    volumeKg,
    averageKg: within.length === 0 ? null : volumeKg / within.length,
  };
}
