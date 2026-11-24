import type { Routine } from '../../../shared/routines.ts';
import type { OpBody } from '../../sync/ops.ts';

/**
 * A new workout, free-form or with a routine's exercises and planned sets. They are copied with
 * ids of their own, so the workout keeps its plan whatever happens to the routine.
 */
export function startOps(
  routine: Routine | null,
  at: { startedAt: string; timezone: string },
): { ops: OpBody[]; result: string } {
  const workoutId = crypto.randomUUID();
  return {
    ops: [
      {
        type: 'startWorkout',
        workoutId,
        ...at,
        ...(routine ? { routine: { id: routine.id, name: routine.name } } : {}),
      },
      ...(routine?.exercises ?? []).map((e): OpBody => ({
        type: 'addWorkoutExercise',
        workoutId,
        workoutExerciseId: crypto.randomUUID(),
        exerciseId: e.exerciseId,
        name: e.name,
        plannedSets: e.sets.map(({ weightKg, reps, rir }) => ({
          id: crypto.randomUUID(),
          weightKg,
          reps,
          rir,
        })),
      })),
    ],
    result: workoutId,
  };
}
