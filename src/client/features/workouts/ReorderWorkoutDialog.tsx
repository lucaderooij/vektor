import type { RefObject } from 'react';
import type { WorkoutDetail } from '../../../shared/workouts.ts';
import { ReorderDialog } from '../exercises/ReorderDialog.tsx';
import { useOrderExercises } from './api.ts';

interface Props {
  workout: WorkoutDetail;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** Reorders a workout's exercises. */
export function ReorderWorkoutDialog({ workout, returnFocusRef, onClose }: Props) {
  const order = useOrderExercises();
  return (
    <ReorderDialog
      items={workout.exercises}
      isPending={order.isPending}
      error={order.error}
      returnFocusRef={returnFocusRef}
      onClose={onClose}
      onSave={(ids) => {
        order.mutate({ workoutId: workout.id, ids }, { onSuccess: onClose });
      }}
    />
  );
}
