import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import {
  exerciseListSchema,
  exerciseNameSchema,
  exerciseSchema,
  type Exercise,
} from '../../../shared/exercises.ts';
import type { ExerciseLoad } from '../../../shared/load.ts';
import { ApiRequestError, apiRequest } from '../../api/request.ts';
import { overlayExercises } from '../../sync/overlay.ts';
import { useOutbox } from '../../sync/useOutbox.ts';
import { useQueuedAction } from '../../sync/useQueuedAction.ts';

export const exercisesQuery = queryOptions({
  queryKey: ['exercises'],
  queryFn: async () => (await apiRequest('/exercises', { schema: exerciseListSchema })).exercises,
});

/** The exercise list with exercises created on this device that haven't synced yet. */
export function useExercises() {
  const query = useQuery(exercisesQuery);
  const { ops } = useOutbox();
  const data = useMemo(() => overlayExercises(query.data, ops), [query.data, ops]);
  const missing = data === undefined;
  return {
    data,
    isPending: missing && query.isPending,
    isError: missing && query.isError,
    refetch: () => query.refetch(),
  };
}

/** Saved on this device first; refused here (not on sync) when the name is taken. */
export function useCreateExercise() {
  const exercises = useExercises();
  return useQueuedAction((name: string) => {
    const parsed = exerciseNameSchema.safeParse(name);
    if (!parsed.success) throw new ApiRequestError('invalid_input', 400, 'Invalid name.');
    const wanted = parsed.data.toLowerCase();
    if (exercises.data?.some((e) => e.name.toLowerCase() === wanted)) {
      throw new ApiRequestError('name_taken', 409, 'This name is already in use.');
    }
    return {
      ops: [{ type: 'createExercise', exerciseId: crypto.randomUUID(), name: parsed.data }],
      result: undefined,
    };
  });
}

/** Makes an exercise a favourite, or no longer one; whether there is room is for the screen. */
export function useSetFavourite() {
  return useQueuedAction((change: { exerciseId: string; favourite: boolean }) => ({
    ops: [{ type: 'setFavourite', ...change }],
    result: undefined,
  }));
}

/** Sets the user's load of an exercise (Future 11b-1); saved offline like a favourite. */
export function useSetLoad() {
  return useQueuedAction((change: { exerciseId: string; load: ExerciseLoad }) => ({
    ops: [{ type: 'setLoad', ...change }],
    result: undefined,
  }));
}

/** Renaming and deleting stay online-only: the server decides whether a name is free or an exercise is used. */
function useInvalidateExercises() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: exercisesQuery.queryKey }),
      // Workouts and routines show exercise names.
      queryClient.invalidateQueries({ queryKey: ['workouts'] }),
      queryClient.invalidateQueries({ queryKey: ['routines'] }),
    ]);
}

export function useRenameExercise() {
  const invalidate = useInvalidateExercises();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }): Promise<Exercise> =>
      apiRequest(`/exercises/${id}`, { method: 'PATCH', body: { name }, schema: exerciseSchema }),
    onSuccess: invalidate,
  });
}

export function useDeleteExercise() {
  const invalidate = useInvalidateExercises();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/exercises/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}
