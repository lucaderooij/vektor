import {
  infiniteQueryOptions,
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { exerciseSchema } from '../../../shared/exercises.ts';
import {
  activeWorkoutSchema,
  workoutDetailSchema,
  workoutHistoryPageSchema,
  workoutExerciseSchema,
  workoutSetSchema,
  type SetInput,
  type SetPatch,
} from '../../../shared/workouts.ts';
import { apiRequest } from '../../api/request.ts';
import { exercisesQuery } from '../exercises/api.ts';

export const activeWorkoutQuery = queryOptions({
  queryKey: ['workouts', 'active'],
  queryFn: async () =>
    (await apiRequest('/workouts/active', { schema: activeWorkoutSchema })).workout,
});

export const workoutHistoryQuery = infiniteQueryOptions({
  queryKey: ['workouts', 'history'],
  queryFn: ({ pageParam }) =>
    apiRequest(
      `/workouts?status=completed${pageParam === null ? '' : `&cursor=${encodeURIComponent(pageParam)}`}`,
      { schema: workoutHistoryPageSchema },
    ),
  initialPageParam: null as string | null,
  getNextPageParam: (lastPage) => lastPage.nextCursor,
});

export const workoutDetailQuery = (id: string) =>
  queryOptions({
    queryKey: ['workouts', 'detail', id],
    queryFn: () => apiRequest(`/workouts/${id}`, { schema: workoutDetailSchema }),
  });

/** Every workout query shares the ['workouts'] prefix: active, history and detail refresh together. */
function useRefreshActive() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['workouts'] });
}

export function useStartWorkout() {
  const refresh = useRefreshActive();
  return useMutation({
    mutationFn: () =>
      apiRequest('/workouts', {
        method: 'POST',
        body: {
          id: crypto.randomUUID(),
          startedAt: new Date().toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        schema: workoutDetailSchema,
      }),
    onSettled: refresh,
  });
}

export function useFinishWorkout() {
  const refresh = useRefreshActive();
  return useMutation({
    mutationFn: (workoutId: string) =>
      apiRequest(`/workouts/${workoutId}`, {
        method: 'PATCH',
        body: { endedAt: new Date().toISOString() },
        schema: workoutDetailSchema,
      }),
    onSuccess: refresh,
  });
}

export function useDiscardWorkout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (workoutId: string) => apiRequest(`/workouts/${workoutId}`, { method: 'DELETE' }),
    // Refresh every workout query except the deleted workout's own detail, which would 404
    // and replace the screen before the caller can navigate away.
    onSuccess: (_data, workoutId) =>
      queryClient.invalidateQueries({
        queryKey: ['workouts'],
        predicate: (query) => !(query.queryKey[1] === 'detail' && query.queryKey[2] === workoutId),
      }),
  });
}

/** Adds an existing exercise, or creates one first when given a new name. */
export function useAddWorkoutExercise() {
  const queryClient = useQueryClient();
  const refresh = useRefreshActive();
  return useMutation({
    mutationFn: async ({
      workoutId,
      exercise,
    }: {
      workoutId: string;
      exercise: { id: string } | { newName: string };
    }) => {
      let exerciseId: string;
      if ('id' in exercise) {
        exerciseId = exercise.id;
      } else {
        const created = await apiRequest('/exercises', {
          method: 'POST',
          body: { id: crypto.randomUUID(), name: exercise.newName },
          schema: exerciseSchema,
        });
        void queryClient.invalidateQueries({ queryKey: exercisesQuery.queryKey });
        exerciseId = created.id;
      }
      return apiRequest(`/workouts/${workoutId}/exercises`, {
        method: 'POST',
        body: { id: crypto.randomUUID(), exerciseId },
        schema: workoutExerciseSchema,
      });
    },
    onSuccess: refresh,
  });
}

export function useRemoveWorkoutExercise() {
  const refresh = useRefreshActive();
  return useMutation({
    mutationFn: ({ workoutId, id }: { workoutId: string; id: string }) =>
      apiRequest(`/workouts/${workoutId}/exercises/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}

export function useLogSet() {
  const refresh = useRefreshActive();
  return useMutation({
    // The set id is chosen with the draft, so a retried or doubled request logs one set.
    mutationFn: ({
      workoutExerciseId,
      set,
    }: {
      workoutExerciseId: string;
      set: SetInput & { id: string };
    }) =>
      apiRequest(`/workout-exercises/${workoutExerciseId}/sets`, {
        method: 'POST',
        body: set,
        schema: workoutSetSchema,
      }),
    onSuccess: refresh,
  });
}

export function useUpdateSet() {
  const refresh = useRefreshActive();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: SetPatch }) =>
      apiRequest(`/sets/${id}`, { method: 'PATCH', body: patch, schema: workoutSetSchema }),
    onSuccess: refresh,
  });
}

export function useDeleteSet() {
  const refresh = useRefreshActive();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/sets/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}
