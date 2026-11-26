import { useMemo } from 'react';
import { useExercises } from '../exercises/api.ts';

/** The exercises' names by id, for the Stronger badges. */
export function useExerciseNames() {
  const { data: exercises, isError } = useExercises();
  const names = useMemo(
    () => exercises && new Map(exercises.map(({ id, name }) => [id, name])),
    [exercises],
  );
  return { names, isError };
}
