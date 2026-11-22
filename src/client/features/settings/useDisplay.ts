import { useMemo } from 'react';
import type { WorkoutSet } from '../../../shared/workouts.ts';
import { formatEffort, formatWeight, topSet } from '../workouts/format.ts';
import { useSettings } from './api.ts';

/** How weights and effort are shown with the current settings. */
export function useDisplay() {
  const { weightUnit, effortUnit } = useSettings();
  return useMemo(
    () => ({
      weightUnit,
      effortUnit,
      weight: (kg: number) => formatWeight(kg, weightUnit),
      topSet: (sets: WorkoutSet[]) => topSet(sets, weightUnit),
      effort: (rir: number) => formatEffort(rir, effortUnit),
    }),
    [weightUnit, effortUnit],
  );
}
