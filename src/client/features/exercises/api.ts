import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { exerciseListSchema, exerciseSchema, type Exercise } from '../../../shared/exercises.ts';
import { apiRequest } from '../../api/request.ts';

export const exercisesQuery = queryOptions({
  queryKey: ['exercises'],
  queryFn: async () => (await apiRequest('/exercises', { schema: exerciseListSchema })).exercises,
});

function useInvalidateExercises() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: exercisesQuery.queryKey });
}

export function useCreateExercise() {
  const invalidate = useInvalidateExercises();
  return useMutation({
    // The id is chosen here, so a retried request can't create a duplicate.
    mutationFn: (name: string): Promise<Exercise> =>
      apiRequest('/exercises', {
        method: 'POST',
        body: { id: crypto.randomUUID(), name },
        schema: exerciseSchema,
      }),
    onSuccess: invalidate,
  });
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
