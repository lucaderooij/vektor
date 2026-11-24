import { queryOptions, useQuery } from '@tanstack/react-query';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  routineListSchema,
  type PlannedSet,
  type Routine,
  type RoutineExercise,
  type RoutinePatch,
} from '../../../shared/routines.ts';
import { apiRequest } from '../../api/request.ts';
import { overlayRoutines } from '../../sync/overlay.ts';
import { useOutbox } from '../../sync/useOutbox.ts';
import { useQueuedAction } from '../../sync/useQueuedAction.ts';
import { useExercises } from '../exercises/api.ts';
import { chooseExercise, type ExerciseChoice } from '../exercises/choose.ts';
import { newPlan } from './plan.ts';

/** Every routine with its planned sets in one answer, so each is on the device offline. */
export const routinesQuery = queryOptions({
  queryKey: ['routines'],
  queryFn: async () => (await apiRequest('/routines', { schema: routineListSchema })).routines,
});

/** The routines, by name, with this device's unsynced changes. */
export function useRoutines() {
  const query = useQuery(routinesQuery);
  const { ops } = useOutbox();
  const data = useMemo(() => overlayRoutines(query.data, ops), [query.data, ops]);
  const missing = data === undefined;
  return {
    data,
    isPending: missing && query.isPending,
    /** Being fetched now; not while there is no connection to fetch them with. */
    isLoading: missing && query.isLoading,
    isError: missing && query.isError,
    refetch: () => query.refetch(),
  };
}

/** One routine: undefined while not known, null when it doesn't exist. */
export function useRoutine(id: string) {
  const query = useQuery(routinesQuery);
  const { data } = useRoutines();
  const found = data?.find((r) => r.id === id);
  // Without the server's list, one that isn't here may still exist.
  const missing = found === undefined && query.data === undefined;
  const routine: Routine | null | undefined = found ?? (missing ? undefined : null);
  return {
    data: routine,
    isPending: missing && query.isPending,
    error: missing ? query.error : null,
  };
}

export function useCreateRoutine() {
  return useQueuedAction((name: string) => {
    const routineId = crypto.randomUUID();
    return { ops: [{ type: 'createRoutine', routineId, name: name.trim() }], result: routineId };
  });
}

export function useUpdateRoutine(routineId: string) {
  return useQueuedAction((patch: RoutinePatch) => ({
    ops: [{ type: 'updateRoutine', routineId, patch }],
    result: undefined,
  }));
}

export function useDeleteRoutine() {
  return useQueuedAction((routineId: string) => ({
    ops: [{ type: 'deleteRoutine', routineId }],
    result: undefined,
  }));
}

/** Adds an existing exercise, or creates one first when given a new name. */
export function useAddRoutineExercise(routineId: string) {
  const exercises = useExercises();
  return useQueuedAction((choice: ExerciseChoice) => {
    const { chosen, ops } = chooseExercise(exercises.data, choice);
    return {
      ops: [
        ...ops,
        {
          type: 'addRoutineExercise',
          routineId,
          routineExerciseId: crypto.randomUUID(),
          exerciseId: chosen.id,
          name: chosen.name,
          sets: newPlan(),
        },
      ],
      result: undefined,
    };
  });
}

export function useRemoveRoutineExercise(routineId: string) {
  return useQueuedAction((routineExerciseId: string) => ({
    ops: [{ type: 'removeRoutineExercise', routineId, routineExerciseId }],
    result: undefined,
  }));
}

export function useOrderRoutineExercises(routineId: string) {
  return useQueuedAction((ids: string[]) => ({
    ops: [{ type: 'orderRoutineExercises', routineId, routineExerciseIds: ids }],
    result: undefined,
  }));
}

/**
 * Changes an exercise's planned sets. They are saved whole, so a change made while the one
 * before it is still being stored builds on that one, not on what the screen shows.
 */
export function usePlannedSets(routineId: string, exercise: RoutineExercise) {
  const save = useQueuedAction((sets: PlannedSet[]) => ({
    ops: [{ type: 'setPlannedSets', routineId, routineExerciseId: exercise.id, sets }],
    result: undefined,
  }));
  const latest = useRef(exercise.sets);
  const saving = useRef(0);
  useLayoutEffect(() => {
    if (saving.current === 0) latest.current = exercise.sets;
  });

  function change(next: (sets: PlannedSet[]) => PlannedSet[], onSuccess?: () => void) {
    latest.current = next(latest.current);
    saving.current++;
    save.mutate(latest.current, {
      ...(onSuccess ? { onSuccess } : {}),
      onSettled: () => {
        saving.current--;
      },
    });
  }

  return { change, error: save.error, isPending: save.isPending };
}
