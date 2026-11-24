import { rirToRpe, rpeToRir } from '../../shared/effort.ts';
import type { PlannedSet } from '../../shared/routines.ts';
import { KG_DECIMALS } from '../../shared/units.ts';

/** A set's numbers as the numeric columns hold them: kg to 4 decimals, effort as RPE. */
export const weightValue = (kg: number): string => kg.toFixed(KG_DECIMALS);
export const rpeValue = (rir: number | null): string | null => rirToRpe(rir)?.toFixed(1) ?? null;
export const rirFromRpe = (rpe: string | null): number | null =>
  rpeToRir(rpe === null ? null : Number(rpe));

/** A planned set's own columns, in a routine (`routine_sets`) or a workout (`planned_sets`). */
export const plannedSetValues = (set: PlannedSet, position: number) => ({
  id: set.id,
  position,
  weightKg: set.weightKg === null ? null : weightValue(set.weightKg),
  reps: set.reps,
  rpe: rpeValue(set.rir),
});

export const toPlannedSet = (row: {
  id: string;
  weightKg: string | null;
  reps: number;
  rpe: string | null;
}): PlannedSet => ({
  id: row.id,
  weightKg: row.weightKg === null ? null : Number(row.weightKg),
  reps: row.reps,
  rir: rirFromRpe(row.rpe),
});
