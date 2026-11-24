import type { PlannedSet } from '../../../shared/routines.ts';
import type { LastTime, SetInput, WorkoutExercise } from '../../../shared/workouts.ts';

/*
 * A workout against its plan (Future 6): what the next sets start from, how far it is, and which
 * exercise is open. The n-th logged set answers the n-th planned set. An exercise without planned
 * sets is free-form.
 */

/** A set's values where the weight may not be known yet. */
export type AheadSet = Omit<PlannedSet, 'id'>;

// Nothing to go by: bodyweight, a common rep target, effort not recorded.
const EMPTY_HANDED: SetInput = { weightKg: 0, reps: 8, rir: null };

const plannedSetsOf = (e: WorkoutExercise): PlannedSet[] => e.plannedSets ?? [];

/**
 * What a planned set leaves open comes from last time's same set (its last one when there were
 * fewer), until today's value differs from last time's: from there on today's carries on. Without
 * a last time, today's value carries on too.
 */
function filled<K extends 'weightKg' | 'rir'>(
  key: K,
  index: number,
  planned: PlannedSet[],
  before: AheadSet | undefined,
  lastTime: LastTime | null,
): AheadSet[K] {
  const last = (n: number) => lastTime?.sets[Math.min(n, lastTime.sets.length - 1)];
  // Only a set that was open too says anything about this one.
  if (before && planned[index - 1]?.[key] === null && before[key] !== last(index - 1)?.[key]) {
    return before[key];
  }
  return last(index)?.[key] ?? null;
}

/** The planned sets not logged yet with what they start from, the one being worked on first. */
function remaining(e: WorkoutExercise, lastTime: LastTime | null): AheadSet[] {
  const planned = plannedSetsOf(e);
  const all: AheadSet[] = [...e.sets];
  for (const [i, set] of planned.entries()) {
    if (i < e.sets.length) continue;
    const before = all[i - 1];
    all.push({
      weightKg: set.weightKg ?? filled('weightKg', i, planned, before, lastTime),
      reps: set.reps,
      rir: set.rir ?? filled('rir', i, planned, before, lastTime),
    });
  }
  return all.slice(e.sets.length);
}

/**
 * The planned sets not logged yet as they are shown: with the weight they will start from, where
 * known, and the effort only where it was planned.
 */
export function plannedAhead(e: WorkoutExercise, lastTime: LastTime | null): AheadSet[] {
  const planned = plannedSetsOf(e);
  return remaining(e, lastTime).map((set, n) => ({
    ...set,
    rir: planned[e.sets.length + n]?.rir ?? null,
  }));
}

/**
 * The values the next set starts with: the plan's, else those of the previous set in this workout,
 * else of last time's first set.
 */
export function nextSet(e: WorkoutExercise, lastTime: LastTime | null): SetInput {
  const [planned] = remaining(e, lastTime);
  if (planned) return { ...planned, weightKg: planned.weightKg ?? EMPTY_HANDED.weightKg };
  const { weightKg, reps, rir } = e.sets.at(-1) ?? lastTime?.sets[0] ?? EMPTY_HANDED;
  return { weightKg, reps, rir };
}

export const isPlanned = (e: WorkoutExercise) => plannedSetsOf(e).length > 0;

const isLeft = (e: WorkoutExercise) => e.sets.length < plannedSetsOf(e).length;

/** Every planned set is logged. */
export const isComplete = (e: WorkoutExercise) => isPlanned(e) && !isLeft(e);

/** A free-form exercise counts as done from its first set. */
export const isTicked = (e: WorkoutExercise) => (isPlanned(e) ? isComplete(e) : e.sets.length > 0);

/** Logged and planned sets of each planned exercise; extra sets don't count. */
export function progress(
  exercises: WorkoutExercise[],
): { id: string; done: number; total: number }[] {
  return exercises.filter(isPlanned).map((e) => {
    const total = plannedSetsOf(e).length;
    return { id: e.id, done: Math.min(e.sets.length, total), total };
  });
}

/** The exercise that is open until one is tapped. */
export function defaultOpen(exercises: WorkoutExercise[]): WorkoutExercise | null {
  return exercises.find(isLeft) ?? exercises.at(-1) ?? null;
}

/** Where to go after an exercise: the next with planned sets left, then from the top. */
export function nextExercise(
  exercises: WorkoutExercise[],
  afterId: string,
): WorkoutExercise | null {
  const at = exercises.findIndex((e) => e.id === afterId);
  const order = [...exercises.slice(at + 1), ...exercises.slice(0, Math.max(at, 0))];
  return order.find(isLeft) ?? null;
}
