import { describe, expect, it } from 'vitest';
import type { BodyEntry } from '../../../shared/body.ts';
import { WEIGHTS, type ExerciseLoad } from '../../../shared/load.ts';
import type { Lift, WorkoutRow } from '../../../shared/workouts.ts';
import { recordsOf } from './records.ts';

const BENCH = '00000000-0000-4000-8000-0000000000e1';
const PULL_UP = '00000000-0000-4000-8000-0000000000e2';

let n = 0;

/** A workout on a day of November 2026, in Tokyo. */
function workout(day: number, ...lifts: [exerciseId: string, ...sets: Lift['sets']][]): WorkoutRow {
  n++;
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    startedAt: `2026-11-${String(day).padStart(2, '0')}T08:00:00.000Z`,
    endedAt: `2026-11-${String(day).padStart(2, '0')}T09:00:00.000Z`,
    timezone: 'Asia/Tokyo',
    routineId: null,
    routineName: null,
    exerciseCount: lifts.length,
    setCount: 1,
    exerciseIds: lifts.map(([exerciseId]) => exerciseId),
    lifts: lifts.map(([exerciseId, ...sets]) => ({ exerciseId, sets })),
    volumeKg: 0,
  };
}

/** A record as "weight × reps, day"; the estimate as "estimate from weight × reps, day". */
function shown(rows: WorkoutRow[], exerciseId = BENCH) {
  const records = recordsOf(rows)?.get(exerciseId);
  if (!records) return records;
  const text = (r: { weightKg: number; reps: number; startedAt: string } | null) =>
    r && `${String(r.weightKg)} × ${String(r.reps)}, ${r.startedAt.slice(8, 10)}`;
  const { heaviest, oneRepMax, bodyweight } = records;
  return {
    heaviest: text(heaviest),
    oneRepMax: oneRepMax && `${oneRepMax.estimateKg.toFixed(2)} from ${text(oneRepMax) ?? ''}`,
    bodyweight: text(bodyweight),
  };
}

describe('recordsOf', () => {
  it('has the date of the workout in its own timezone', () => {
    expect(recordsOf([workout(3, [BENCH, [100, 5]])])?.get(BENCH)?.heaviest).toEqual({
      weightKg: 100,
      reps: 5,
      startedAt: '2026-11-03T08:00:00.000Z',
      timezone: 'Asia/Tokyo',
    });
  });

  it('keeps each exercise apart, and has none of one that was never done', () => {
    const rows = [workout(1, [BENCH, [80, 5]], [PULL_UP, [10, 3]])];

    expect(shown(rows)?.heaviest).toBe('80 × 5, 01');
    expect(shown(rows, PULL_UP)?.heaviest).toBe('10 × 3, 01');
    expect(shown([workout(1, [PULL_UP, [10, 3]])])).toBeUndefined();
    expect(recordsOf([])?.size).toBe(0);
  });

  it('takes the most weight, then the most reps at that weight', () => {
    const rows = [
      workout(1, [BENCH, [80, 12], [100, 3]]),
      workout(2, [BENCH, [100, 5]]),
      workout(3, [BENCH, [95, 10], [100, 4]]),
    ];

    expect(shown(rows)?.heaviest).toBe('100 × 5, 02');
  });

  it('keeps the first date of a record that was equalled', () => {
    const rows = [workout(1, [BENCH, [100, 5]]), workout(2, [BENCH, [100, 5]])];

    expect(shown(rows)).toEqual({
      heaviest: '100 × 5, 01',
      oneRepMax: '112.51 from 100 × 5, 01',
      bodyweight: null,
    });
    const reps = [workout(1, [PULL_UP, [0, 9]]), workout(2, [PULL_UP, [0, 9]])];
    expect(shown(reps, PULL_UP)?.bodyweight).toBe('0 × 9, 01');
  });

  it('estimates the 1RM from the best set, which need not be the heaviest', () => {
    const rows = [workout(1, [BENCH, [100, 1], [90, 6]]), workout(2, [BENCH, [80, 8]])];

    expect(shown(rows)).toEqual({
      heaviest: '100 × 1, 01',
      oneRepMax: '104.53 from 90 × 6, 01',
      bodyweight: null,
    });
  });

  it('estimates it from sets of at most 10 reps', () => {
    expect(shown([workout(1, [BENCH, [90, 11], [60, 10]])])).toEqual({
      heaviest: '90 × 11, 01',
      oneRepMax: '80.02 from 60 × 10, 01',
      bodyweight: null,
    });
    expect(shown([workout(1, [BENCH, [90, 11]])])?.oneRepMax).toBeNull();
  });

  it('has the most reps with bodyweight alone', () => {
    const rows = [
      workout(1, [PULL_UP, [0, 12]]),
      workout(2, [PULL_UP, [0, 15]]),
      workout(3, [PULL_UP, [0, 8]]),
    ];

    expect(shown(rows, PULL_UP)).toEqual({
      heaviest: null,
      oneRepMax: null,
      bodyweight: '0 × 15, 02',
    });
  });

  it('estimates nothing for an exercise also done with bodyweight alone', () => {
    const before = [workout(1, [PULL_UP, [0, 15]]), workout(2, [PULL_UP, [10, 5]])];
    const after = [workout(1, [PULL_UP, [10, 5]]), workout(2, [PULL_UP, [0, 15]])];

    expect(shown(before, PULL_UP)).toEqual({
      heaviest: '10 × 5, 02',
      oneRepMax: null,
      bodyweight: '0 × 15, 01',
    });
    expect(shown(after, PULL_UP)).toEqual({
      heaviest: '10 × 5, 01',
      oneRepMax: null,
      bodyweight: '0 × 15, 02',
    });
  });

  it('counts an exercise done twice in a workout', () => {
    const rows = [workout(1, [BENCH, [80, 5]], [PULL_UP, [0, 5]], [BENCH, [100, 1]])];

    expect(shown(rows)?.heaviest).toBe('100 × 1, 01');
  });

  it('has none of an exercise whose sets were all of 0 reps', () => {
    expect(recordsOf([workout(1, [BENCH])])?.size).toBe(0);
  });

  it('is not known while a row saved by an earlier version says nothing of it', () => {
    const old = workout(1, [BENCH, [100, 5]]);
    delete old.lifts;

    expect(recordsOf([old, workout(2, [BENCH, [80, 5]])])).toBeUndefined();
    expect(recordsOf(undefined)).toBeUndefined();
  });
});

describe('recordsOf with Bodyweight exercises (Future 11b-1)', () => {
  const weighIn = (measuredOn: string, value: number): BodyEntry => ({
    id: crypto.randomUUID(),
    kind: 'weight',
    measuredOn,
    value,
    updatedAt: '2026-11-01T10:00:00.000Z',
  });
  const share = (sharePct: number): ExerciseLoad => ({
    kind: 'bodyweight',
    sharePct,
    origin: 'typed',
    studyRow: null,
  });
  const context = (sharePct: number, ...weighIns: BodyEntry[]) => ({
    loads: new Map([[PULL_UP, share(sharePct)]]),
    weighIns,
  });

  it('estimates from share × the weigh-in + the added weight, with the weigh-in it used', () => {
    const rows = [workout(20, [PULL_UP, [0, 8], [10, 5]])];
    const records = recordsOf(rows, context(100, weighIn('2026-11-10', 80)))?.get(PULL_UP);

    // 80 kg × 8 → 99.3; 90 kg × 5 → 101.3 (Brzycki).
    expect(records?.oneRepMax).toMatchObject({
      weightKg: 10,
      reps: 5,
      loadKg: 90,
      weighIn: { measuredOn: '2026-11-10', kg: 80 },
    });
    expect(records?.oneRepMax?.estimateKg).toBeCloseTo(101.26, 2);
    expect(records?.heaviest).toMatchObject({ weightKg: 10, reps: 5 });
    expect(records?.bodyweight).toMatchObject({ weightKg: 0, reps: 8 });
  });

  it('gives no estimate from a workout without a weigh-in within 30 days, until one is added', () => {
    const rows = [workout(20, [PULL_UP, [0, 8]])];
    expect(recordsOf(rows, context(100, weighIn('2026-10-20', 80)))?.get(PULL_UP)?.oneRepMax).toBe(
      null,
    );
    expect(
      recordsOf(rows, context(100, weighIn('2026-10-20', 80), weighIn('2026-12-19', 81)))?.get(
        PULL_UP,
      )?.oneRepMax,
    ).toMatchObject({ weighIn: { measuredOn: '2026-12-19', kg: 81 } });
  });

  it('gives none from a set over 10 reps', () => {
    const rows = [workout(20, [PULL_UP, [0, 11]])];
    expect(recordsOf(rows, context(100, weighIn('2026-11-20', 80)))?.get(PULL_UP)?.oneRepMax).toBe(
      null,
    );
  });

  it('counts the share of the bodyweight in every workout', () => {
    const rows = [workout(20, [PULL_UP, [0, 5]])];
    const records = recordsOf(rows, context(50, weighIn('2026-11-20', 80)))?.get(PULL_UP);
    expect(records?.oneRepMax?.loadKg).toBe(40);
    expect(records?.oneRepMax?.estimateKg).toBeCloseTo(45.0, 1);
  });

  it('keeps an exercise set back to Weights as before: none with bodyweight alone', () => {
    const rows = [workout(20, [PULL_UP, [0, 8], [10, 5]])];
    const weights = { loads: new Map([[PULL_UP, WEIGHTS]]), weighIns: [weighIn('2026-11-20', 80)] };
    expect(recordsOf(rows, weights)?.get(PULL_UP)?.oneRepMax).toBe(null);
  });
});
