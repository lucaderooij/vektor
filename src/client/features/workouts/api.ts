import { queryOptions, useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import type { Routine } from '../../../shared/routines.ts';
import {
  lastTimesSchema,
  recentWorkoutsSchema,
  workoutDetailSchema,
  workoutRowsSchema,
  type LastTime,
  type SetInput,
  type SetPatch,
  type WorkoutDetail,
  type WorkoutRow,
} from '../../../shared/workouts.ts';
import { apiRequest } from '../../api/request.ts';
import { deviceTimezone } from '../settings/timezone.ts';
import { queryClient } from '../../queryClient.ts';
import {
  overlayActive,
  overlayLastTimes,
  overlayRecent,
  overlayRows,
  overlayWorkout,
} from '../../sync/overlay.ts';
import { useOutbox } from '../../sync/useOutbox.ts';
import { useQueuedAction } from '../../sync/useQueuedAction.ts';
import { useExercises } from '../exercises/api.ts';
import { chooseExercise, type ExerciseChoice } from '../exercises/choose.ts';
import { activeWorkoutQuery } from './queries.ts';
import { startOps } from './start.ts';

/*
 * Queries hold the server's data only. The read hooks below lay this device's changes over
 * it, and the change hooks save to the outbox, which syncs in the background. So every
 * screen works the same with or without a connection.
 */

export const workoutDetailQuery = (id: string) =>
  queryOptions({
    queryKey: ['workouts', 'detail', id],
    queryFn: () => apiRequest(`/workouts/${id}`, { schema: workoutDetailSchema }),
  });

/** Every exercise's last time in one answer, so each is on the device in a gym without signal. */
export const lastTimesQuery = queryOptions({
  queryKey: ['workouts', 'last-times'],
  queryFn: async () =>
    (await apiRequest('/workouts/last-times', { schema: lastTimesSchema })).lastTimes,
});

// A week, and the most two timezones can differ (26 hours), rounded up.
const RECENT_MS = 9 * 24 * 60 * 60 * 1000;

/** The last days' completed workouts as a whole. One entry, so it doesn't pile up per week. */
export const recentWorkoutsQuery = queryOptions({
  queryKey: ['workouts', 'recent'],
  queryFn: async () => {
    const from = new Date(Date.now() - RECENT_MS).toISOString();
    return (
      await apiRequest(`/workouts/recent?from=${encodeURIComponent(from)}`, {
        schema: recentWorkoutsSchema,
      })
    ).workouts;
  },
});

/** How many of the newest workouts are on the device as a whole, to open and edit offline. */
const KEPT_WORKOUTS = 30;

/** What History and the totals need of every completed workout, oldest first. */
export const workoutRowsQuery = queryOptions({
  queryKey: ['workouts', 'rows'],
  queryFn: async () => {
    const { workouts } = await apiRequest('/workouts/rows', { schema: workoutRowsSchema });
    for (const { id } of workouts.slice(-KEPT_WORKOUTS)) {
      void queryClient
        .query({ ...workoutDetailQuery(id), staleTime: 60_000 })
        .catch(() => undefined);
    }
    return workouts;
  },
});

interface Read<T> {
  /** undefined: not loaded (yet); null: none or deleted. */
  data: T | undefined;
  isPending: boolean;
  isError: boolean;
  /** Only set when there is nothing to show. */
  error: unknown;
}

function read<T>(
  data: T | undefined,
  query: { isPending: boolean; isError: boolean; error: unknown },
): Read<T> {
  const missing = data === undefined;
  return {
    data,
    isPending: missing && query.isPending,
    isError: missing && query.isError,
    error: missing ? query.error : null,
  };
}

export function useActiveWorkout(): Read<WorkoutDetail | null> {
  const query = useQuery(activeWorkoutQuery);
  const { ops } = useOutbox();
  const data = useMemo(() => overlayActive(query.data, ops), [query.data, ops]);
  return read(data, query);
}

/** The cached server copy of one workout: its detail, else the active workout if it's that one. */
function cachedWorkout(id: string, active: WorkoutDetail | null | undefined) {
  return (
    queryClient.getQueryData(workoutDetailQuery(id).queryKey) ??
    (active?.id === id ? active : undefined)
  );
}

export function useWorkout(id: string): Read<WorkoutDetail | null> {
  const query = useQuery(workoutDetailQuery(id));
  const active = useQuery(activeWorkoutQuery);
  const { ops } = useOutbox();
  const data = useMemo(
    () => overlayWorkout(id, query.data ?? (active.data?.id === id ? active.data : undefined), ops),
    [id, query.data, active.data, ops],
  );
  return read(data, query);
}

/** Each exercise's last time; undefined while not known. Pick one with `lastTimeFor`. */
export function useLastTimes(): LastTime[] | undefined {
  const query = useQuery(lastTimesQuery);
  const active = useQuery(activeWorkoutQuery);
  const { ops } = useOutbox();
  return useMemo(
    () =>
      overlayLastTimes(query.data, ops, (id) =>
        overlayWorkout(id, cachedWorkout(id, active.data), ops),
      ),
    [query.data, active.data, ops],
  );
}

/** At least this week's completed workouts, oldest first; undefined while not known. */
export function useRecentWorkouts() {
  const query = useQuery(recentWorkoutsQuery);
  const active = useQuery(activeWorkoutQuery);
  const { ops } = useOutbox();
  const data = useMemo(
    () =>
      overlayRecent(query.data, ops, (id) =>
        overlayWorkout(
          id,
          query.data?.find((w) => w.id === id) ?? cachedWorkout(id, active.data),
          ops,
        ),
      ),
    [query.data, active.data, ops],
  );
  const missing = data === undefined;
  return { data, isLoading: missing && query.isLoading, isError: missing && query.isError };
}

/** The rows as the server has them, and what lays this device's changes over them. */
function useRows() {
  const query = useQuery(workoutRowsQuery);
  const active = useQuery(activeWorkoutQuery);
  const { ops } = useOutbox();
  const overlay = useCallback(
    (base: WorkoutRow[] | undefined) =>
      overlayRows(base, ops, (id) => overlayWorkout(id, cachedWorkout(id, active.data), ops)),
    [active.data, ops],
  );
  return { query, overlay };
}

/** Every completed workout's row, oldest first; undefined while not known. */
export function useWorkoutRows() {
  const { query, overlay } = useRows();
  const data = useMemo(() => overlay(query.data), [overlay, query.data]);
  return { data, isError: data === undefined && query.isError };
}

/**
 * The completed workouts' rows, oldest first. Until the server's are known, those finished on this
 * device; undefined when there are none.
 */
export function useHistoryRows() {
  const { query, overlay } = useRows();
  const data = useMemo(() => {
    const rows = overlay(query.data ?? []);
    return query.data === undefined && rows?.length === 0 ? undefined : rows;
  }, [overlay, query.data]);
  return { data, isError: data === undefined && query.isError };
}

const now = () => new Date().toISOString();

/** Starts a workout from a routine, or (null) a free-form one. */
export function useStartWorkout() {
  return useQueuedAction((routine: Routine | null) =>
    // A workout needs a timezone; a device that reports none counts as UTC.
    startOps(routine, { startedAt: now(), timezone: deviceTimezone() ?? 'UTC' }),
  );
}

export function useFinishWorkout() {
  return useQueuedAction((workoutId: string) => ({
    ops: [{ type: 'finishWorkout', workoutId, endedAt: now() }],
    result: undefined,
  }));
}

export function useDiscardWorkout() {
  return useQueuedAction((workoutId: string) => ({
    ops: [{ type: 'deleteWorkout', workoutId }],
    result: undefined,
  }));
}

/** Adds an existing exercise, or creates one first when given a new name. */
export function useAddWorkoutExercise() {
  const exercises = useExercises();
  return useQueuedAction(
    ({ workoutId, exercise }: { workoutId: string; exercise: ExerciseChoice }) => {
      const { chosen, ops } = chooseExercise(exercises.data, exercise);
      const workoutExerciseId = crypto.randomUUID();
      return {
        ops: [
          ...ops,
          {
            type: 'addWorkoutExercise',
            workoutId,
            workoutExerciseId,
            exerciseId: chosen.id,
            name: chosen.name,
          },
        ],
        result: workoutExerciseId,
      };
    },
  );
}

export function useRemoveWorkoutExercise() {
  return useQueuedAction(({ workoutId, id }: { workoutId: string; id: string }) => ({
    ops: [{ type: 'removeWorkoutExercise', workoutId, workoutExerciseId: id }],
    result: undefined,
  }));
}

export function useOrderExercises() {
  return useQueuedAction(({ workoutId, ids }: { workoutId: string; ids: string[] }) => ({
    ops: [{ type: 'orderExercises', workoutId, workoutExerciseIds: ids }],
    result: undefined,
  }));
}

export function useLogSet() {
  // The set id is chosen with the draft, so a retried or doubled request logs one set.
  return useQueuedAction(
    ({
      workoutId,
      workoutExerciseId,
      set,
    }: {
      workoutId: string;
      workoutExerciseId: string;
      set: SetInput & { id: string };
    }) => ({
      ops: [
        {
          type: 'addSet',
          workoutId,
          workoutExerciseId,
          setId: set.id,
          weightKg: set.weightKg,
          reps: set.reps,
          rir: set.rir,
        },
      ],
      result: set.id,
    }),
  );
}

export function useUpdateSet() {
  return useQueuedAction(
    ({ workoutId, id, patch }: { workoutId: string; id: string; patch: SetPatch }) => ({
      ops: [{ type: 'updateSet', workoutId, setId: id, patch }],
      result: undefined,
    }),
  );
}

export function useDeleteSet() {
  return useQueuedAction(({ workoutId, id }: { workoutId: string; id: string }) => ({
    ops: [{ type: 'deleteSet', workoutId, setId: id }],
    result: undefined,
  }));
}
