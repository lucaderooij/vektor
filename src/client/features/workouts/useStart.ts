import { useNavigate } from '@tanstack/react-router';
import type { Routine } from '../../../shared/routines.ts';
import { useActiveWorkout, useStartWorkout } from './api.ts';

/** Starting a workout, from a routine or (null) free-form, and the one in progress, if any. */
export function useStart() {
  const navigate = useNavigate();
  const active = useActiveWorkout();
  const starting = useStartWorkout();
  return {
    inProgress: active.data ?? null,
    /** Not now: one is being started, or it isn't known yet whether one is in progress. */
    busy: active.isPending || starting.isPending,
    error: starting.error,
    start: (routine: Routine | null) => {
      starting.mutate(routine, {
        onSuccess: () => void navigate({ to: '/workout', state: { startedWorkout: true } }),
      });
    },
  };
}

export type Start = ReturnType<typeof useStart>;
