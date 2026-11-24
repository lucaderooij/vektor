import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { exercisesQuery } from '../exercises/api.ts';
import { routinesQuery } from '../routines/queries.ts';
import {
  lastTimesQuery,
  recentWorkoutsQuery,
  workoutHistoryQuery,
  workoutTotalsQuery,
} from './api.ts';

/**
 * Loads what a workout without a connection needs (exercises, last times, routines) and what it
 * ends up in (History, this week, the totals), so they are on the device whichever screen was opened.
 */
export function useOfflineData(): void {
  useQuery(exercisesQuery);
  useQuery(lastTimesQuery);
  useQuery(routinesQuery);
  useQuery(recentWorkoutsQuery);
  useQuery(workoutTotalsQuery);
  useInfiniteQuery(workoutHistoryQuery);
}
