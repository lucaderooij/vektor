import type { WorkoutRow } from '../../../shared/workouts.ts';
import { workoutMinutes } from '../workouts/format.ts';

/*
 * The badges (Future 10), worked out on the device from the completed workouts, as the totals and the
 * records are: a change made here counts at once, and a deleted workout takes its tiers with it.
 */

export type BadgeKind = 'workouts' | 'volume' | 'time' | 'beaten' | 'stronger';

/** The workout a tier was reached in. */
export interface Reached {
  startedAt: string;
  timezone: string;
}

export interface Badge {
  /** The kind, or "stronger:" and the exercise's id. */
  key: string;
  kind: BadgeKind;
  /** Of a Stronger badge. */
  exerciseId?: string;
  /**
   * The amount each tier needs, lowest first: workouts, kg of volume, minutes, records beaten, or, of
   * a Stronger badge, the kg or reps that are that much more than the first time.
   */
  tiers: number[];
  /** Per tier, where it was reached; null: not (yet). */
  reached: (Reached | null)[];
  /** How much there is now, in the tiers' unit. */
  amount: number;
  /** Of a Stronger badge: the first workout's heaviest weight, or its most reps with bodyweight. */
  base?: { value: number; unit: 'kg' | 'reps' };
}

export const WORKOUT_TIERS = [1, 10, 25, 50, 100, 250, 500, 1000];
export const VOLUME_TIERS = [10_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000];
export const HOUR_TIERS = [10, 25, 50, 100, 250, 500];
export const BEATEN_TIERS = [1, 5, 10, 25, 50, 100, 250];
/** How much more than the first time each Stronger tier is. */
export const STRONGER_STEPS = [0.1, 0.25, 0.5, 1];

/** Adds up an amount, and where each tier was reached. */
class Counter {
  amount = 0;
  readonly tiers: number[];
  readonly reached: (Reached | null)[];

  constructor(tiers: number[]) {
    this.tiers = tiers;
    this.reached = tiers.map(() => null);
  }

  /** The amount is now this, in the workout given. */
  set(amount: number, at: Reached) {
    this.amount = amount;
    this.tiers.forEach((tier, i) => {
      // Within a rounding of the sums: 82.5 × 1.1 is 90.75, and so is a set of it.
      if (this.reached[i] === null && amount >= tier - 1e-9) this.reached[i] = at;
    });
  }

  add(amount: number, at: Reached) {
    this.set(this.amount + amount, at);
  }

  badge(kind: BadgeKind, more: Partial<Badge> = {}): Badge {
    return {
      key: kind,
      kind,
      tiers: this.tiers,
      reached: this.reached,
      amount: this.amount,
      ...more,
    };
  }
}

interface Best {
  /** The most added weight, then the most reps at it; null without added weight. */
  heaviest: { weightKg: number; reps: number } | null;
  /** The most reps without added weight; null: none. */
  bodyweight: number | null;
}

type Heaviest = NonNullable<Best['heaviest']>;

/** More weight, or as much for more reps. */
const heavier = (is: Heaviest, was: Heaviest) =>
  is.weightKg > was.weightKg || (is.weightKg === was.weightKg && is.reps > was.reps);

function bestOf(sets: [weightKg: number, reps: number][]): Best {
  let heaviest: Best['heaviest'] = null;
  let bodyweight: number | null = null;
  for (const [weightKg, reps] of sets) {
    if (weightKg === 0) bodyweight = Math.max(bodyweight ?? 0, reps);
    else if (heaviest === null || heavier({ weightKg, reps }, heaviest)) {
      heaviest = { weightKg, reps };
    }
  }
  return { heaviest, bodyweight };
}

/** Whether a workout's best beats an earlier record: never when there was none of that kind. */
function beats(earlier: Best, now: Best): boolean {
  const moreWeight =
    earlier.heaviest !== null && now.heaviest !== null && heavier(now.heaviest, earlier.heaviest);
  const moreReps =
    earlier.bodyweight !== null && now.bodyweight !== null && now.bodyweight > earlier.bodyweight;
  return moreWeight || moreReps;
}

/** Of both: the heavier set and the most reps. */
function better(a: Best, b: Best): Best {
  const heaviest =
    a.heaviest === null || (b.heaviest !== null && heavier(b.heaviest, a.heaviest))
      ? b.heaviest
      : a.heaviest;
  const bodyweight =
    a.bodyweight === null || b.bodyweight === null
      ? (a.bodyweight ?? b.bodyweight)
      : Math.max(a.bodyweight, b.bodyweight);
  return { heaviest, bodyweight };
}

interface Stronger {
  exerciseId: string;
  base: NonNullable<Badge['base']>;
  counter: Counter;
}

function strongerFrom(exerciseId: string, first: Best): Stronger {
  const base: Stronger['base'] =
    first.heaviest === null
      ? { value: first.bodyweight ?? 0, unit: 'reps' }
      : { value: first.heaviest.weightKg, unit: 'kg' };
  const tiers = STRONGER_STEPS.map((step) =>
    base.unit === 'reps'
      ? Math.ceil(base.value * (1 + step) - 1e-9)
      : Math.round(base.value * (1 + step) * 1e6) / 1e6,
  );
  return { exerciseId, base, counter: new Counter(tiers) };
}

/** What a Stronger badge counts of a workout's best: its weight or its reps. */
const strongerAmount = ({ base }: Stronger, best: Best): number | null =>
  base.unit === 'kg' ? (best.heaviest?.weightKg ?? null) : best.bodyweight;

/**
 * Every badge, from the completed workouts, oldest first: the totals' in a fixed order, then a
 * Stronger one per exercise in the order they were first done. Undefined while not known: rows saved
 * by an earlier version don't say what was lifted.
 */
export function badgesOf(rows: WorkoutRow[] | undefined): Badge[] | undefined {
  if (rows === undefined || rows.some((row) => row.lifts === undefined)) return undefined;
  const workouts = new Counter(WORKOUT_TIERS);
  const volume = new Counter(VOLUME_TIERS);
  const time = new Counter(HOUR_TIERS.map((hours) => hours * 60));
  const beaten = new Counter(BEATEN_TIERS);
  const records = new Map<string, Best>();
  const stronger = new Map<string, Stronger>();

  for (const row of rows) {
    const at = { startedAt: row.startedAt, timezone: row.timezone };
    workouts.add(1, at);
    volume.add(row.volumeKg, at);
    time.add(workoutMinutes(row.startedAt, row.endedAt), at);
    let beatenHere = 0;
    for (const { exerciseId, sets } of row.lifts ?? []) {
      // Nothing was lifted: no start for Stronger.
      if (sets.length === 0) continue;
      const best = bestOf(sets);
      const earlier = records.get(exerciseId);
      if (earlier === undefined) {
        records.set(exerciseId, best);
        stronger.set(exerciseId, strongerFrom(exerciseId, best));
      } else {
        if (beats(earlier, best)) beatenHere++;
        records.set(exerciseId, better(earlier, best));
      }
      const its = stronger.get(exerciseId);
      const amount = its && strongerAmount(its, best);
      if (its && amount !== null && amount !== undefined && amount > its.counter.amount) {
        its.counter.set(amount, at);
      }
    }
    if (beatenHere > 0) beaten.add(beatenHere, at);
  }

  return [
    workouts.badge('workouts'),
    volume.badge('volume'),
    time.badge('time'),
    beaten.badge('beaten'),
    ...[...stronger.values()].map(({ exerciseId, base, counter }) =>
      counter.badge('stronger', { key: `stronger:${exerciseId}`, exerciseId, base }),
    ),
  ];
}

/** How many tiers have been reached. */
export const earnedCount = (badge: Badge): number => badge.reached.filter((r) => r !== null).length;

/** Where the highest tier reached was reached; null: none. */
export const latest = (badge: Badge): Reached | null =>
  badge.reached.findLast((r) => r !== null) ?? null;

/** The badges with a tier, the one reached most recently first; of one workout, in their order. */
export function recentBadges(badges: Badge[], count: number): Badge[] {
  return badges
    .map((badge, index) => ({ badge, index, at: latest(badge) }))
    .filter((b): b is typeof b & { at: Reached } => b.at !== null)
    .sort((a, b) => Date.parse(b.at.startedAt) - Date.parse(a.at.startedAt) || a.index - b.index)
    .slice(0, count)
    .map(({ badge }) => badge);
}
