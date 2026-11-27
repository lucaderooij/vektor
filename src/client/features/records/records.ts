import type { BodyEntry } from '../../../shared/body.ts';
import { setLoadKg, weighInFor, WEIGHTS, type ExerciseLoad } from '../../../shared/load.ts';
import { estimateOneRepMax } from '../../../shared/one-rep-max.ts';
import type { WorkoutRow } from '../../../shared/workouts.ts';
import { workoutDay } from '../workouts/format.ts';

/*
 * The personal records (Future 9), worked out on the device from what was lifted in each completed
 * workout, so a change made here counts at once. A Bodyweight exercise (Future 11b-1) estimates its
 * 1RM from share × the workout's weigh-in + the added weight; its other records stay the added weight.
 */

/** A set that is a record, and the workout it was done in. */
export interface RecordSet {
  /** The added weight. */
  weightKg: number;
  reps: number;
  startedAt: string;
  timezone: string;
}

/** The weigh-in a Bodyweight exercise's estimate used. */
export interface UsedWeighIn {
  measuredOn: string;
  kg: number;
}

export interface OneRepMaxRecord extends RecordSet {
  estimateKg: number;
  /** Bodyweight exercises: what the set moved, and the weigh-in it counted. */
  loadKg?: number;
  weighIn?: UsedWeighIn;
}

export interface ExerciseRecords {
  /** The most added weight, then the most reps at it; null: only done with bodyweight. */
  heaviest: RecordSet | null;
  /**
   * The highest estimate; null: none, or a Weights exercise was also done with bodyweight alone, or a
   * Bodyweight one had no weigh-in near any of its workouts.
   */
  oneRepMax: OneRepMaxRecord | null;
  /** The most reps without added weight; null: always done with. */
  bodyweight: RecordSet | null;
}

/** What the records need besides the workouts: the user's loads and weigh-ins. */
export interface RecordsContext {
  loads: Map<string, ExerciseLoad>;
  weighIns: BodyEntry[];
}

const NO_CONTEXT: RecordsContext = { loads: new Map(), weighIns: [] };

/** A record equalled later stays the first one's: only a better one replaces it. */
function withSet(records: ExerciseRecords, set: RecordSet): ExerciseRecords {
  const { heaviest, bodyweight } = records;
  if (set.weightKg === 0) {
    return bodyweight === null || set.reps > bodyweight.reps
      ? { ...records, bodyweight: set }
      : records;
  }
  const isHeaviest =
    heaviest === null ||
    set.weightKg > heaviest.weightKg ||
    (set.weightKg === heaviest.weightKg && set.reps > heaviest.reps);
  return isHeaviest ? { ...records, heaviest: set } : records;
}

/** The estimate of a set that moved `loadKg`, when it beats the record. */
function withEstimate(
  records: ExerciseRecords,
  set: RecordSet,
  loadKg: number,
  weighIn: UsedWeighIn | null,
): ExerciseRecords {
  const estimateKg = estimateOneRepMax(loadKg, set.reps);
  if (estimateKg === null) return records;
  if (records.oneRepMax !== null && estimateKg <= records.oneRepMax.estimateKg) return records;
  const oneRepMax: OneRepMaxRecord =
    weighIn === null ? { ...set, estimateKg } : { ...set, estimateKg, loadKg, weighIn };
  return { ...records, oneRepMax };
}

const NONE: ExerciseRecords = { heaviest: null, oneRepMax: null, bodyweight: null };

/**
 * Each exercise's records, from every completed workout, oldest first. Undefined while not known:
 * rows saved by an earlier version don't say what was lifted.
 */
export function recordsOf(
  rows: WorkoutRow[] | undefined,
  { loads, weighIns }: RecordsContext = NO_CONTEXT,
): Map<string, ExerciseRecords> | undefined {
  if (rows === undefined) return undefined;
  const all = new Map<string, ExerciseRecords>();
  for (const row of rows) {
    const { lifts, startedAt, timezone } = row;
    if (lifts === undefined) return undefined;
    let weighIn: UsedWeighIn | null | undefined;
    for (const { exerciseId, sets } of lifts) {
      const load = loads.get(exerciseId) ?? WEIGHTS;
      if (load.kind === 'bodyweight' && weighIn === undefined) {
        const entry = weighInFor(weighIns, workoutDay(row));
        weighIn = entry && { measuredOn: entry.measuredOn, kg: entry.value };
      }
      for (const [weightKg, reps] of sets) {
        const set = { weightKg, reps, startedAt, timezone };
        let records = withSet(all.get(exerciseId) ?? NONE, set);
        if (load.kind === 'weights') {
          if (weightKg > 0) records = withEstimate(records, set, weightKg, null);
        } else if (weighIn) {
          const loadKg = setLoadKg(load, weightKg, weighIn.kg);
          if (loadKg !== null) records = withEstimate(records, set, loadKg, weighIn);
        }
        all.set(exerciseId, records);
      }
    }
  }
  // With bodyweight alone a Weights exercise's load isn't known, so neither is what could be lifted.
  for (const [id, records] of all) {
    const isWeights = (loads.get(id) ?? WEIGHTS).kind === 'weights';
    if (isWeights && records.bodyweight !== null) all.set(id, { ...records, oneRepMax: null });
  }
  return all;
}
