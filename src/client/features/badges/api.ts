import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useWorkoutRows, workoutRowsQuery } from '../workouts/api.ts';
import { badgesOf } from './badges.ts';

/** Every badge with this device's changes; undefined while not known. */
export function useBadges() {
  const { data: rows, isError } = useWorkoutRows();
  const { isFetching } = useQuery(workoutRowsQuery);
  const data = useMemo(() => badgesOf(rows), [rows]);
  return {
    data,
    // Rows saved by an earlier version don't say what was lifted, and new ones aren't coming.
    isError: data === undefined && (isError || (rows !== undefined && !isFetching)),
  };
}
