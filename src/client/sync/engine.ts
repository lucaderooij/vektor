import { ApiRequestError, apiRequest } from '../api/request.ts';
import { isQuiet, type Op } from './ops.ts';
import type { Outbox } from './outbox.ts';

export interface Request {
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  body?: unknown;
}

/** `retry`: the server couldn't be reached or failed (5xx); try again later. */
export type SendResult =
  { kind: 'ok' } | { kind: 'retry' } | { kind: 'refused'; status: number; code: string };

export interface EngineDeps {
  outbox: Outbox;
  send(req: Request): Promise<SendResult>;
  /** The id of the user's exercise with this name (case-insensitive), or null. */
  findExerciseIdByName(name: string): Promise<string | null>;
  /** The id of the server's workout in progress, or null. */
  findActiveWorkoutId(): Promise<string | null>;
  /** Refreshes the server's data; true when it shows these synced ops, so they can go. */
  refetch(synced: Op[]): Promise<boolean>;
  now(): number;
}

/** The existing API call for an op. The API accepts every create again with the same id. */
export function toRequest(op: Op): Request {
  switch (op.type) {
    case 'startWorkout':
      return {
        method: 'POST',
        path: '/workouts',
        body: {
          id: op.workoutId,
          startedAt: op.startedAt,
          timezone: op.timezone,
          ...(op.routine ? { routine: op.routine } : {}),
        },
      };
    case 'finishWorkout':
      return { method: 'PATCH', path: `/workouts/${op.workoutId}`, body: { endedAt: op.endedAt } };
    case 'deleteWorkout':
      return { method: 'DELETE', path: `/workouts/${op.workoutId}` };
    case 'createExercise':
      return { method: 'POST', path: '/exercises', body: { id: op.exerciseId, name: op.name } };
    case 'setFavourite':
      return {
        method: op.favourite ? 'PUT' : 'DELETE',
        path: `/exercises/${op.exerciseId}/favourite`,
      };
    case 'setLoad':
      return { method: 'PUT', path: `/exercises/${op.exerciseId}/load`, body: op.load };
    case 'addWorkoutExercise':
      return {
        method: 'POST',
        path: `/workouts/${op.workoutId}/exercises`,
        body: {
          id: op.workoutExerciseId,
          exerciseId: op.exerciseId,
          ...(op.plannedSets ? { plannedSets: op.plannedSets } : {}),
        },
      };
    case 'removeWorkoutExercise':
      return {
        method: 'DELETE',
        path: `/workouts/${op.workoutId}/exercises/${op.workoutExerciseId}`,
      };
    case 'orderExercises':
      return {
        method: 'PUT',
        path: `/workouts/${op.workoutId}/exercise-order`,
        body: { ids: op.workoutExerciseIds },
      };
    case 'addSet':
      return {
        method: 'POST',
        path: `/workout-exercises/${op.workoutExerciseId}/sets`,
        body: { id: op.setId, weightKg: op.weightKg, reps: op.reps, rir: op.rir },
      };
    case 'updateSet':
      return { method: 'PATCH', path: `/sets/${op.setId}`, body: op.patch };
    case 'deleteSet':
      return { method: 'DELETE', path: `/sets/${op.setId}` };
    case 'createRoutine':
      return { method: 'POST', path: '/routines', body: { id: op.routineId, name: op.name } };
    case 'updateRoutine':
      return { method: 'PATCH', path: `/routines/${op.routineId}`, body: op.patch };
    case 'deleteRoutine':
      return { method: 'DELETE', path: `/routines/${op.routineId}` };
    case 'addRoutineExercise':
      return {
        method: 'POST',
        path: `/routines/${op.routineId}/exercises`,
        body: { id: op.routineExerciseId, exerciseId: op.exerciseId, sets: op.sets },
      };
    case 'setPlannedSets':
      return {
        method: 'PATCH',
        path: `/routines/${op.routineId}/exercises/${op.routineExerciseId}`,
        body: { sets: op.sets },
      };
    case 'removeRoutineExercise':
      return {
        method: 'DELETE',
        path: `/routines/${op.routineId}/exercises/${op.routineExerciseId}`,
      };
    case 'orderRoutineExercises':
      return {
        method: 'PUT',
        path: `/routines/${op.routineId}/exercise-order`,
        body: { ids: op.routineExerciseIds },
      };
    case 'updateSettings':
      return { method: 'PATCH', path: '/settings', body: op.patch };
    case 'setTimezone':
      return { method: 'PATCH', path: '/settings', body: { timezone: op.timezone } };
    case 'addBodyEntry':
      return {
        method: 'POST',
        path: '/body-entries',
        body: { id: op.entryId, kind: op.kind, measuredOn: op.measuredOn, value: op.value },
      };
    case 'updateBodyEntry':
      return { method: 'PATCH', path: `/body-entries/${op.entryId}`, body: op.patch };
    case 'deleteBodyEntry':
      return { method: 'DELETE', path: `/body-entries/${op.entryId}` };
  }
}

const DELETES = new Set<Op['type']>([
  'deleteWorkout',
  'removeWorkoutExercise',
  'deleteSet',
  'deleteRoutine',
  'removeRoutineExercise',
  'deleteBodyEntry',
]);

/** After this many 5xx answers to one op it is set aside, so it can't block every later op. */
export const MAX_SERVER_ERRORS = 5;

/** Sorts an HTTP outcome: unreachable, timed out (408) or throttled (429) is worth retrying. */
export function classify(status: number, code: string): SendResult {
  if (status === 0 || status === 408 || status === 429) return { kind: 'retry' };
  return { kind: 'refused', status, code };
}

/** Sets a refused op aside for the user to see, or drops it when the user never made it. */
async function refuse(outbox: Outbox, op: Op, code: string): Promise<void> {
  if (isQuiet(op)) await outbox.discard(op.opId);
  else await outbox.markRejected(op.opId, code);
}

/**
 * Sends the pending ops one at a time, in the order they were made. Stops at the first op
 * that can't get through, so later ops never overtake it. Once nothing is pending, refetches
 * and drops the synced ops: the refreshed server data now shows them.
 */
export async function syncOnce(deps: EngineDeps): Promise<'idle' | 'drained' | 'blocked'> {
  const { outbox } = deps;
  // The cached lists may not show what the server has: an op was folded into something there, or
  // was refused because something changed there.
  let stale = false;
  for (;;) {
    const op = outbox.snapshot().ops.find((o) => o.status === 'pending');
    if (!op) break;

    const result = await deps.send(toRequest(op));
    if (result.kind === 'retry') return 'blocked';
    if (result.kind === 'ok' || (result.status === 404 && DELETES.has(op.type))) {
      await outbox.markSynced(op.opId, deps.now());
      continue;
    }
    if (result.status >= 500) {
      // The server failed; try again later, but don't let one op hold up the rest forever.
      if ((await outbox.markServerError(op.opId)) < MAX_SERVER_ERRORS) return 'blocked';
      await refuse(outbox, op, result.code);
      continue;
    }
    if (op.type === 'createExercise' && result.code === 'name_taken') {
      let existing: string | null;
      try {
        existing = await deps.findExerciseIdByName(op.name);
      } catch {
        return 'blocked';
      }
      if (existing === op.exerciseId) {
        // This very exercise, from an earlier try: shown until the lists are refetched.
        await outbox.markSynced(op.opId, deps.now());
        continue;
      }
      if (existing !== null) {
        // Use the exercise the server already has; the create itself is no longer needed.
        await outbox.replaceExerciseId(op.exerciseId, existing);
        await outbox.discard(op.opId);
        stale = true;
        continue;
      }
    }
    if (op.type === 'startWorkout' && result.code === 'workout_in_progress') {
      // A workout is already in progress on the server (started elsewhere, or before this
      // device knew): log into that one rather than losing this session's sets.
      let active: string | null;
      try {
        active = await deps.findActiveWorkoutId();
      } catch {
        return 'blocked';
      }
      if (active === null) {
        // Finished in the meantime: start again later, but not forever.
        if ((await outbox.markServerError(op.opId)) < MAX_SERVER_ERRORS) return 'blocked';
        await outbox.markRejected(op.opId, result.code);
        continue;
      }
      await outbox.replaceWorkoutId(op.workoutId, active);
      await outbox.markSynced(op.opId, deps.now());
      continue;
    }
    await refuse(outbox, op, result.code);
    if (!isQuiet(op)) stale = true;
  }

  const synced = outbox.snapshot().ops.filter((o) => o.status === 'synced');
  if (!stale && synced.length === 0) return 'idle';
  const refetchStart = deps.now();
  let refreshed: boolean;
  try {
    refreshed = await deps.refetch(synced);
  } catch {
    refreshed = false;
  }
  // Ops synced before the refetch started are in its data; anything later stays overlaid.
  if (refreshed) await outbox.purgeSynced(refetchStart + 1);
  return 'drained';
}

/** Sends a request through the API client and sorts the outcome. */
export async function httpSend(req: Request): Promise<SendResult> {
  try {
    // A half-open connection (weak gym Wi-Fi) must not hold the sync forever.
    await apiRequest(req.path, {
      method: req.method,
      body: req.body,
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    return { kind: 'ok' };
  } catch (error) {
    return error instanceof ApiRequestError
      ? classify(error.status, error.code)
      : { kind: 'retry' };
  }
}

const SEND_TIMEOUT_MS = 15_000;

interface LockManagerLike {
  request(name: string, callback: () => Promise<void>): Promise<void>;
}

/**
 * One sync at a time: a kick during a run asks for exactly one more run after it.
 * `onResult` hears how each run ended.
 */
export function createSyncRunner(
  deps: EngineDeps,
  onResult: (result: 'idle' | 'drained' | 'blocked') => void = () => undefined,
): { kick(): void; running(): boolean } {
  let running = false;
  // Kicks asked for and kicks served: a kick during a run is served by one more run.
  let requested = 0;
  let served = 0;

  const locks = (globalThis as { navigator?: { locks?: LockManagerLike } }).navigator?.locks;
  const exclusive = (fn: () => Promise<void>) => (locks ? locks.request('vektor-sync', fn) : fn());

  async function loop() {
    try {
      while (served < requested) {
        served = requested;
        await exclusive(async () => {
          // Other tabs may have added ops since this tab last looked.
          await deps.outbox.load();
          onResult(await syncOnce(deps));
        });
      }
    } catch {
      // Storage failed; the next trigger tries again.
    } finally {
      running = false;
    }
  }

  return {
    kick() {
      requested++;
      if (running) return;
      running = true;
      void loop();
    },
    running: () => running,
  };
}
