import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useWorkoutRows, workoutRowsQuery } from '../workouts/api.ts';
import { recordsOf } from './records.ts';

/** Every exercise's records with this device's changes; undefined while not known. */
export function useRecords() {
  const { data: rows, isError } = useWorkoutRows();
  const { isFetching } = useQuery(workoutRowsQuery);
  const data = useMemo(() => recordsOf(rows), [rows]);
  return {
    data,
    // Rows saved by an earlier version don't say what was lifted, and new ones aren't coming.
    isError: data === undefined && (isError || (rows !== undefined && !isFetching)),
  };
}
