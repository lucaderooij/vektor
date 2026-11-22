import { ApiRequestError, apiRequest } from '../api/request.ts';
import type { Op } from './ops.ts';
import type { Outbox } from './outbox.ts';

export interface Request {
  method: 'POST' | 'PATCH' | 'DELETE';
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
  /** Refreshes every workout and exercise query; true when all of them succeeded. */
  refetch(): Promise<boolean>;
  now(): number;
}

/** The existing API call for an op. The API accepts every create again with the same id. */
export function toRequest(op: Op): Request {
  switch (op.type) {
    case 'startWorkout':
      return {
        method: 'POST',
        path: '/workouts',
        body: { id: op.workoutId, startedAt: op.startedAt, timezone: op.timezone },
      };
    case 'finishWorkout':
      return { method: 'PATCH', path: `/workouts/${op.workoutId}`, body: { endedAt: op.endedAt } };
    case 'deleteWorkout':
      return { method: 'DELETE', path: `/workouts/${op.workoutId}` };
    case 'createExercise':
      return { method: 'POST', path: '/exercises', body: { id: op.exerciseId, name: op.name } };
    case 'addWorkoutExercise':
      return {
        method: 'POST',
        path: `/workouts/${op.workoutId}/exercises`,
        body: { id: op.workoutExerciseId, exerciseId: op.exerciseId },
      };
    case 'removeWorkoutExercise':
      return {
        method: 'DELETE',
        path: `/workouts/${op.workoutId}/exercises/${op.workoutExerciseId}`,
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
  }
}

const DELETES = new Set<Op['type']>(['deleteWorkout', 'removeWorkoutExercise', 'deleteSet']);

/**
 * Sends the pending ops one at a time, in the order they were made. Stops at the first op
 * that can't get through, so later ops never overtake it. Once nothing is pending, refetches
 * and drops the synced ops: the refreshed server data now shows them.
 */
export async function syncOnce(deps: EngineDeps): Promise<'idle' | 'drained' | 'blocked'> {
  const { outbox } = deps;
  for (;;) {
    const op = outbox.snapshot().ops.find((o) => o.status === 'pending');
    if (!op) break;

    const result = await deps.send(toRequest(op));
    if (result.kind === 'retry') return 'blocked';
    if (result.kind === 'ok' || (result.status === 404 && DELETES.has(op.type))) {
      await outbox.markSynced(op.opId, deps.now());
      continue;
    }
    if (op.type === 'createExercise' && result.code === 'name_taken') {
      let existing: string | null;
      try {
        existing = await deps.findExerciseIdByName(op.name);
      } catch {
        return 'blocked';
      }
      if (existing !== null) {
        await outbox.replaceExerciseId(op.exerciseId, existing);
        await outbox.markSynced(op.opId, deps.now());
        continue;
      }
    }
    await outbox.markRejected(op.opId, result.code);
  }

  if (!outbox.snapshot().ops.some((o) => o.status === 'synced')) return 'idle';
  const refetchStart = deps.now();
  let refreshed: boolean;
  try {
    refreshed = await deps.refetch();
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
    await apiRequest(req.path, { method: req.method, body: req.body });
    return { kind: 'ok' };
  } catch (error) {
    if (error instanceof ApiRequestError && error.status >= 400 && error.status < 500) {
      return { kind: 'refused', status: error.status, code: error.code };
    }
    return { kind: 'retry' };
  }
}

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
