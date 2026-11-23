import type { RefObject } from 'react';
import { ExercisePickerDialog } from '../exercises/ExercisePickerDialog.tsx';
import { useAddWorkoutExercise } from './api.ts';

interface Props {
  open: boolean;
  workoutId: string;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** Called with the new workout exercise's id, so the screen can open it. */
  onAdded: (workoutExerciseId: string) => void;
}

/** Adds an exercise to a workout. */
export function AddExerciseDialog({ open, workoutId, returnFocusRef, onClose, onAdded }: Props) {
  const add = useAddWorkoutExercise();
  return (
    <ExercisePickerDialog
      open={open}
      isPending={add.isPending}
      error={add.error}
      returnFocusRef={returnFocusRef}
      onClose={onClose}
      onChoose={(exercise) => {
        add.mutate(
          { workoutId, exercise },
          {
            onSuccess: (workoutExerciseId) => {
              onAdded(workoutExerciseId);
              onClose();
            },
          },
        );
      }}
    />
  );
}
