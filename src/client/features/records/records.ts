import { estimateOneRepMax } from '../../../shared/one-rep-max.ts';
import type { WorkoutRow } from '../../../shared/workouts.ts';

/*
 * The personal records (Future 9), worked out on the device from what was lifted in each completed
 * workout, so a change made here counts at once.
 */

/** A set that is a record, and the workout it was done in. */
export interface RecordSet {
  weightKg: number;
  reps: number;
  startedAt: string;
  timezone: string;
}

export interface ExerciseRecords {
  /** The most added weight, then the most reps at it; null: only done with bodyweight. */
  heaviest: RecordSet | null;
  /** The highest estimate; null: none, or the exercise was also done with bodyweight alone. */
  oneRepMax: (RecordSet & { estimateKg: number }) | null;
  /** The most reps without added weight; null: always done with. */
  bodyweight: RecordSet | null;
}

/** A record equalled later stays the first one's: only a better one replaces it. */
function withSet(records: ExerciseRecords, set: RecordSet): ExerciseRecords {
  const { heaviest, oneRepMax, bodyweight } = records;
  if (set.weightKg === 0) {
    return bodyweight === null || set.reps > bodyweight.reps
      ? { ...records, bodyweight: set }
      : records;
  }
  const isHeaviest =
    heaviest === null ||
    set.weightKg > heaviest.weightKg ||
    (set.weightKg === heaviest.weightKg && set.reps > heaviest.reps);
  const estimateKg = estimateOneRepMax(set.weightKg, set.reps);
  const isStrongest =
    estimateKg !== null && (oneRepMax === null || estimateKg > oneRepMax.estimateKg);
  return {
    ...records,
    heaviest: isHeaviest ? set : heaviest,
    oneRepMax: isStrongest ? { ...set, estimateKg } : oneRepMax,
  };
}

const NONE: ExerciseRecords = { heaviest: null, oneRepMax: null, bodyweight: null };

/**
 * Each exercise's records, from every completed workout, oldest first. Undefined while not known:
 * rows saved by an earlier version don't say what was lifted.
 */
export function recordsOf(
  rows: WorkoutRow[] | undefined,
): Map<string, ExerciseRecords> | undefined {
  if (rows === undefined) return undefined;
  const all = new Map<string, ExerciseRecords>();
  for (const { lifts, startedAt, timezone } of rows) {
    if (lifts === undefined) return undefined;
    for (const { exerciseId, sets } of lifts) {
      for (const [weightKg, reps] of sets) {
        const set = { weightKg, reps, startedAt, timezone };
        all.set(exerciseId, withSet(all.get(exerciseId) ?? NONE, set));
      }
    }
  }
  // With bodyweight alone an exercise's load isn't known, so neither is what could be lifted once.
  for (const [id, records] of all) {
    if (records.bodyweight !== null) all.set(id, { ...records, oneRepMax: null });
  }
  return all;
}
