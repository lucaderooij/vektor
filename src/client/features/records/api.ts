import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { loadOf } from '../../../shared/load.ts';
import { useBodyEntries } from '../body/api.ts';
import { useExercises } from '../exercises/api.ts';
import { useWorkoutRows, workoutRowsQuery } from '../workouts/api.ts';
import { recordsOf } from './records.ts';

/** Every exercise's records with this device's changes; undefined while not known. */
export function useRecords() {
  const { data: rows, isError } = useWorkoutRows();
  const { isFetching } = useQuery(workoutRowsQuery);
  // Bodyweight exercises estimate from the user's share and weigh-ins (Future 11b-1).
  const { data: exercises } = useExercises();
  const { data: weighIns } = useBodyEntries();
  const data = useMemo(
    () =>
      recordsOf(rows, {
        loads: new Map((exercises ?? []).map((e) => [e.id, loadOf(e)])),
        weighIns: weighIns ?? [],
      }),
    [rows, exercises, weighIns],
  );
  return {
    data,
    // Rows saved by an earlier version don't say what was lifted, and new ones aren't coming.
    isError: data === undefined && (isError || (rows !== undefined && !isFetching)),
  };
}
