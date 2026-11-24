import type { Exercise } from '../../shared/exercises.ts';
import { applyOrder } from '../../shared/order.ts';
import type { Routine, RoutineExercise } from '../../shared/routines.ts';
import { NO_SCHEDULE } from '../../shared/schedule.ts';
import { applySettingsPatch, DEFAULT_SETTINGS, type Settings } from '../../shared/settings.ts';
import { volumeLoad } from '../../shared/volume.ts';
import type {
  LastTime,
  WorkoutDetail,
  WorkoutExercise,
  WorkoutHistoryPage,
  WorkoutSummary,
  WorkoutTotals,
} from '../../shared/workouts.ts';
import { opTime, type Op } from './ops.ts';

/*
 * What a screen shows is the server's data with this device's unsynced (and recently synced)
 * changes laid over it. Every rule is idempotent: a create already in the server data is
 * skipped, an update is an assignment, a delete is a filter. So an op that has synced, but
 * whose effect the cached server data doesn't show yet, can stay overlaid without doubling.
 * Inputs are never changed: they are TanStack Query's shared cached objects.
 */

const live = (ops: Op[]) => ops.filter((op) => op.status !== 'rejected');

const nextPosition = (items: { position: number }[]) =>
  items.reduce((max, item) => Math.max(max, item.position), -1) + 1;

function mapExercises(
  w: WorkoutDetail,
  fn: (e: WorkoutExercise) => WorkoutExercise,
): WorkoutDetail {
  return { ...w, exercises: w.exercises.map(fn) };
}

function applyOp(w: WorkoutDetail | null | undefined, op: Op): WorkoutDetail | null | undefined {
  if (op.type === 'startWorkout') {
    return (
      w ?? {
        id: op.workoutId,
        startedAt: op.startedAt,
        endedAt: null,
        timezone: op.timezone,
        ...(op.routine ? { routine: op.routine } : {}),
        exercises: [],
      }
    );
  }
  if (!w) return w;

  switch (op.type) {
    case 'finishWorkout':
      return { ...w, endedAt: op.endedAt };
    case 'deleteWorkout':
      return null;
    case 'addWorkoutExercise':
      if (w.exercises.some((e) => e.id === op.workoutExerciseId)) return w;
      return {
        ...w,
        exercises: [
          ...w.exercises,
          {
            id: op.workoutExerciseId,
            exerciseId: op.exerciseId,
            name: op.name,
            position: nextPosition(w.exercises),
            sets: [],
            ...(op.plannedSets ? { plannedSets: op.plannedSets } : {}),
          },
        ],
      };
    case 'removeWorkoutExercise':
      return { ...w, exercises: w.exercises.filter((e) => e.id !== op.workoutExerciseId) };
    case 'orderExercises':
      return {
        ...w,
        exercises: applyOrder(w.exercises, op.workoutExerciseIds).map((e, position) => ({
          ...e,
          position,
        })),
      };
    case 'addSet':
      return mapExercises(w, (e) =>
        e.id !== op.workoutExerciseId || e.sets.some((s) => s.id === op.setId)
          ? e
          : {
              ...e,
              sets: [
                ...e.sets,
                {
                  id: op.setId,
                  position: nextPosition(e.sets),
                  weightKg: op.weightKg,
                  reps: op.reps,
                  rir: op.rir,
                },
              ],
            },
      );
    case 'updateSet': {
      const patch = Object.fromEntries(
        Object.entries(op.patch).filter(([, value]) => value !== undefined),
      );
      return mapExercises(w, (e) =>
        e.sets.some((s) => s.id === op.setId)
          ? { ...e, sets: e.sets.map((s) => (s.id === op.setId ? { ...s, ...patch } : s)) }
          : e,
      );
    }
    case 'deleteSet':
      return mapExercises(w, (e) =>
        e.sets.some((s) => s.id === op.setId)
          ? { ...e, sets: e.sets.filter((s) => s.id !== op.setId) }
          : e,
      );
    case 'createExercise':
    case 'createRoutine':
    case 'updateRoutine':
    case 'deleteRoutine':
    case 'addRoutineExercise':
    case 'setPlannedSets':
    case 'removeRoutineExercise':
    case 'orderRoutineExercises':
    case 'updateSettings':
    case 'setTimezone':
      return w;
  }
}

/** One workout with this device's changes. `undefined`: not known here; `null`: deleted. */
export function overlayWorkout(
  id: string,
  base: WorkoutDetail | null | undefined,
  ops: Op[],
): WorkoutDetail | null | undefined {
  let w = base;
  for (const op of live(ops)) {
    if ('workoutId' in op && op.workoutId === id) w = applyOp(w, op);
  }
  return w;
}

/** The workout in progress, if any, after this device's changes. */
export function overlayActive(
  base: WorkoutDetail | null | undefined,
  ops: Op[],
): WorkoutDetail | null | undefined {
  const candidates = new Set<string>();
  if (base) candidates.add(base.id);
  for (const op of live(ops)) if (op.type === 'startWorkout') candidates.add(op.workoutId);
  if (candidates.size === 0) return base;

  const inProgress = [...candidates]
    .map((id) => overlayWorkout(id, id === base?.id ? base : undefined, ops))
    .filter((w): w is WorkoutDetail => !!w && w.endedAt === null)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  if (inProgress[0]) return inProgress[0];
  // Nothing in progress: known to be none only if the server said so or a change ended it.
  return base === undefined && !live(ops).some((op) => op.type === 'startWorkout')
    ? undefined
    : null;
}

export function summarize(w: WorkoutDetail): WorkoutSummary {
  return {
    id: w.id,
    startedAt: w.startedAt,
    endedAt: w.endedAt ?? w.startedAt,
    timezone: w.timezone,
    routineName: w.routine?.name ?? null,
    exerciseCount: w.exercises.filter((e) => e.sets.length > 0).length,
    setCount: w.exercises.reduce((sum, e) => sum + e.sets.length, 0),
  };
}

/** A workout's row in the totals, as the server makes it. */
export function totalsOf(w: WorkoutDetail): WorkoutTotals {
  return {
    id: w.id,
    startedAt: w.startedAt,
    endedAt: w.endedAt ?? w.startedAt,
    timezone: w.timezone,
    volumeKg: volumeLoad(w.exercises.flatMap((e) => e.sets)),
  };
}

/** History pages with this device's changes: finished, edited and deleted workouts. */
export function overlayHistory(
  pages: WorkoutHistoryPage[],
  ops: Op[],
  workoutFor: (id: string) => WorkoutDetail | null | undefined,
): WorkoutHistoryPage[] {
  const touched = new Set<string>();
  for (const op of live(ops)) if ('workoutId' in op) touched.add(op.workoutId);
  if (touched.size === 0) return pages;

  let result = pages;
  for (const id of touched) {
    const w = workoutFor(id);
    if (w === undefined) continue;
    const listed = result.some((p) => p.workouts.some((s) => s.id === id));
    if (w === null || w.endedAt === null) {
      if (listed) {
        result = result.map((p) => ({ ...p, workouts: p.workouts.filter((s) => s.id !== id) }));
      }
    } else if (listed) {
      const summary = summarize(w);
      result = result.map((p) => ({
        ...p,
        workouts: p.workouts.map((s) => (s.id === id ? summary : s)),
      }));
    } else {
      result = insertSummary(result, summarize(w));
    }
  }
  return result;
}

/** Newest first, like the server: into the page whose range it falls in (or the first). */
function insertSummary(pages: WorkoutHistoryPage[], summary: WorkoutSummary): WorkoutHistoryPage[] {
  if (pages.length === 0) return [{ workouts: [summary], nextCursor: null }];
  const index = Math.max(
    0,
    pages.findIndex((p, i) => {
      const last = p.workouts.at(-1);
      return !last || last.startedAt <= summary.startedAt || i === pages.length - 1;
    }),
  );
  return pages.map((p, i) => {
    if (i !== index) return p;
    const workouts = [...p.workouts, summary].sort((a, b) =>
      b.startedAt === a.startedAt
        ? b.id.localeCompare(a.id)
        : b.startedAt.localeCompare(a.startedAt),
    );
    return { ...p, workouts };
  });
}

/** The workouts changed on this device as they are here, as far as known; null: deleted. */
function changedWorkouts(
  ops: Op[],
  workoutFor: (id: string) => WorkoutDetail | null | undefined,
): Map<string, WorkoutDetail | null> {
  const changed = new Map<string, WorkoutDetail | null>();
  for (const op of live(ops)) {
    if (!('workoutId' in op) || changed.has(op.workoutId)) continue;
    const w = workoutFor(op.workoutId);
    if (w !== undefined) changed.set(op.workoutId, w);
  }
  return changed;
}

const oldestFirst = (a: { id: string; startedAt: string }, b: { id: string; startedAt: string }) =>
  Date.parse(a.startedAt) - Date.parse(b.startedAt) || (a.id < b.id ? -1 : 1);

/**
 * Completed workouts with this device's changes, oldest first like the server's. Without the
 * server's list only those finished here are known; undefined when there are none.
 */
export function overlayRecent(
  base: WorkoutDetail[] | undefined,
  ops: Op[],
  workoutFor: (id: string) => WorkoutDetail | null | undefined,
): WorkoutDetail[] | undefined {
  const changed = changedWorkouts(ops, workoutFor);
  if (changed.size === 0) return base;
  const finished = [...changed.values()].filter(
    (w): w is WorkoutDetail => w !== null && w.endedAt !== null,
  );
  if (base === undefined && finished.length === 0) return undefined;
  return [...(base ?? []).filter((w) => !changed.has(w.id)), ...finished].sort(oldestFirst);
}

/**
 * The totals' rows with this device's changes, oldest first. Unknown without the server's: the
 * workouts finished here alone would add up to a wrong total.
 */
export function overlayTotals(
  base: WorkoutTotals[] | undefined,
  ops: Op[],
  workoutFor: (id: string) => WorkoutDetail | null | undefined,
): WorkoutTotals[] | undefined {
  if (base === undefined) return undefined;
  const changed = changedWorkouts(ops, workoutFor);
  // Nothing of a deleted workout may be left on the device to see the deletion in.
  for (const op of live(ops)) if (op.type === 'deleteWorkout') changed.set(op.workoutId, null);
  if (changed.size === 0) return base;
  const finished = [...changed.values()].filter(
    (w): w is WorkoutDetail => w !== null && w.endedAt !== null,
  );
  return [...base.filter((w) => !changed.has(w.id)), ...finished.map(totalsOf)].sort(oldestFirst);
}

/** What a completed workout holds per exercise, as last-time entries. */
function lastTimesIn(w: WorkoutDetail): LastTime[] {
  const entries = new Map<string, LastTime>();
  for (const e of w.exercises) {
    if (e.sets.length === 0) continue;
    const sets = e.sets.map(({ weightKg, reps, rir }) => ({ weightKg, reps, rir }));
    const entry = entries.get(e.exerciseId);
    if (entry) entry.sets.push(...sets);
    else {
      entries.set(e.exerciseId, {
        exerciseId: e.exerciseId,
        workoutId: w.id,
        startedAt: w.startedAt,
        timezone: w.timezone,
        sets,
      });
    }
  }
  return [...entries.values()];
}

/** The server's order: newest start, then highest id. */
function isNewer(a: LastTime, b: LastTime): boolean {
  const difference = Date.parse(a.startedAt) - Date.parse(b.startedAt);
  return difference === 0 ? a.workoutId > b.workoutId : difference > 0;
}

/**
 * Each exercise's last time with this device's changes: a workout changed here counts as it is
 * on this device. When that leaves an exercise without an entry (its last workout was deleted
 * here), it has none until the next sync brings the workout before it.
 */
export function overlayLastTimes(
  base: LastTime[] | undefined,
  ops: Op[],
  workoutFor: (id: string) => WorkoutDetail | null | undefined,
): LastTime[] | undefined {
  const touched = changedWorkouts(ops, workoutFor);
  if (touched.size === 0) return base;

  const latest = new Map<string, LastTime>();
  const candidates = [
    ...(base ?? []).filter((entry) => !touched.has(entry.workoutId)),
    ...[...touched.values()].flatMap((w) => (w && w.endedAt !== null ? lastTimesIn(w) : [])),
  ];
  for (const entry of candidates) {
    const known = latest.get(entry.exerciseId);
    if (!known || isNewer(entry, known)) latest.set(entry.exerciseId, entry);
  }
  return [...latest.values()];
}

/** An exercise's last time seen from a workout: from another workout that started before it. */
export function lastTimeFor(
  lastTimes: LastTime[] | undefined,
  exerciseId: string,
  workout: { id: string; startedAt: string },
): LastTime | null {
  const entry = lastTimes?.find((l) => l.exerciseId === exerciseId);
  return entry &&
    entry.workoutId !== workout.id &&
    Date.parse(entry.startedAt) < Date.parse(workout.startedAt)
    ? entry
    : null;
}

/** The server's order: case-insensitive name, then name. */
function compareNames(a: { name: string }, b: { name: string }): number {
  const la = a.name.toLowerCase();
  const lb = b.name.toLowerCase();
  if (la !== lb) return la < lb ? -1 : 1;
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

/** The exercise list with exercises created on this device. */
export function overlayExercises(list: Exercise[] | undefined, ops: Op[]): Exercise[] | undefined {
  if (list === undefined) return undefined;
  const added: Exercise[] = [];
  for (const op of live(ops)) {
    if (op.type !== 'createExercise') continue;
    if (list.some((e) => e.id === op.exerciseId) || added.some((e) => e.id === op.exerciseId)) {
      continue;
    }
    const at = opTime(op);
    added.push({ id: op.exerciseId, name: op.name, createdAt: at, updatedAt: at });
  }
  return added.length === 0 ? list : [...list, ...added].sort(compareNames);
}

function applyRoutineOp(list: Routine[], op: Op): Routine[] {
  if (!('routineId' in op)) return list;
  if (op.type === 'createRoutine') {
    if (list.some((r) => r.id === op.routineId)) return list;
    return [...list, { id: op.routineId, name: op.name, schedule: NO_SCHEDULE, exercises: [] }];
  }
  if (op.type === 'deleteRoutine') return list.filter((r) => r.id !== op.routineId);

  return list.map((r) => {
    if (r.id !== op.routineId) return r;
    if (op.type === 'updateRoutine') {
      return {
        ...r,
        name: op.patch.name ?? r.name,
        schedule: op.patch.schedule ?? r.schedule,
      };
    }
    return {
      ...r,
      exercises: routineExercises(r.exercises, op).map((e, position) => ({ ...e, position })),
    };
  });
}

type RoutineExerciseOp = Extract<
  Op,
  {
    type:
      'addRoutineExercise' | 'setPlannedSets' | 'removeRoutineExercise' | 'orderRoutineExercises';
  }
>;

function routineExercises(list: RoutineExercise[], op: RoutineExerciseOp): RoutineExercise[] {
  switch (op.type) {
    case 'addRoutineExercise':
      if (list.some((e) => e.id === op.routineExerciseId)) return list;
      return [
        ...list,
        {
          id: op.routineExerciseId,
          exerciseId: op.exerciseId,
          name: op.name,
          position: list.length,
          sets: op.sets,
        },
      ];
    case 'setPlannedSets':
      return list.map((e) => (e.id === op.routineExerciseId ? { ...e, sets: op.sets } : e));
    case 'removeRoutineExercise':
      return list.filter((e) => e.id !== op.routineExerciseId);
    case 'orderRoutineExercises':
      return applyOrder(list, op.routineExerciseIds);
  }
}

/**
 * The routines with this device's changes, by name. Without the server's list (not loaded yet)
 * only those created here are known; undefined when there are none.
 */
export function overlayRoutines(base: Routine[] | undefined, ops: Op[]): Routine[] | undefined {
  const changes = live(ops).filter((op) => 'routineId' in op);
  if (changes.length === 0) return base;
  if (base === undefined && !changes.some((op) => op.type === 'createRoutine')) return undefined;
  return [...changes.reduce(applyRoutineOp, base ?? [])].sort(compareNames);
}

type Added = 'timezone' | 'totalsPeriod';

/** Settings as cached on a device, possibly from before some existed (Futures 3 and 8). */
export type CachedSettings = Omit<Settings, Added> & Partial<Pick<Settings, Added>>;

const isComplete = (settings: CachedSettings): settings is Settings =>
  settings.timezone !== undefined && settings.totalsPeriod !== undefined;

/** The settings with this device's changes, applied in the order they were made. */
export function overlaySettings(settings: CachedSettings, ops: Op[]): Settings {
  let result: Settings = isComplete(settings)
    ? settings
    : {
        ...settings,
        timezone: settings.timezone ?? DEFAULT_SETTINGS.timezone,
        totalsPeriod: settings.totalsPeriod ?? DEFAULT_SETTINGS.totalsPeriod,
      };
  for (const op of live(ops)) {
    if (op.type === 'updateSettings') result = applySettingsPatch(result, op.patch);
    if (op.type === 'setTimezone') result = { ...result, timezone: op.timezone };
  }
  return result;
}
