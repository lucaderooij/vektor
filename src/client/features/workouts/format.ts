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
