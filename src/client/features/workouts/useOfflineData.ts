import { useQuery } from '@tanstack/react-query';
import { bodyEntriesQuery } from '../body/queries.ts';
import { exercisesQuery } from '../exercises/api.ts';
import { routinesQuery } from '../routines/queries.ts';
import { lastTimesQuery, recentWorkoutsQuery, workoutRowsQuery } from './api.ts';

/**
 * Loads what a workout without a connection needs (exercises, last times, routines) and what it
 * ends up in (History, this week, the totals), so they are on the device whichever screen was opened.
 * The body entries too: the weigh-in reminder needs them on any screen (Future 11a).
 */
export function useOfflineData(): void {
  useQuery(exercisesQuery);
  useQuery(lastTimesQuery);
  useQuery(routinesQuery);
  useQuery(recentWorkoutsQuery);
  useQuery(workoutRowsQuery);
  useQuery(bodyEntriesQuery);
}
