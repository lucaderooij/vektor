import { describe, expect, it } from 'vitest';
import type { BodyEntry } from './body.ts';
import {
  calculatedShare,
  exerciseLoadSchema,
  loadOf,
  measuredShare,
  regularPushUpShare,
  setLoadKg,
  STUDY_SHARES,
  WEIGHTS,
  weighInFor,
  type ExerciseLoad,
} from './load.ts';

const entry = (kind: BodyEntry['kind'], measuredOn: string, value = 80): BodyEntry => ({
  id: crypto.randomUUID(),
  kind,
  measuredOn,
  value,
  updatedAt: '2026-11-26T10:00:00.000Z',
});

const bodyweight = (
  sharePct: number,
  origin: Extract<ExerciseLoad, { kind: 'bodyweight' }>['origin'] = 'typed',
  studyRow: Extract<ExerciseLoad, { kind: 'bodyweight' }>['studyRow'] = null,
): ExerciseLoad => ({ kind: 'bodyweight', sharePct, origin, studyRow });

describe('STUDY_SHARES', () => {
  it('holds the confirmed values of Wurm et al. 2010 and Sánchez-Moreno et al. 2017', () => {
    expect(Object.fromEntries(Object.entries(STUDY_SHARES).map(([id, s]) => [id, s.pct]))).toEqual({
      pushUp: 64,
      pushUpFeet30: 70,
      pushUpFeet60: 74,
      pushUpHands30: 55,
      pushUpHands60: 41,
      pushUpKnees: 49,
      pullUp: 100,
    });
  });
});

describe('weighInFor', () => {
  it('picks the weigh-in closest to the day', () => {
    const entries = [entry('weight', '2026-11-01', 80), entry('weight', '2026-11-12', 82)];
    expect(weighInFor(entries, '2026-11-10')?.value).toBe(82);
  });

  it('counts 30 days before and after, not 31', () => {
    expect(weighInFor([entry('weight', '2026-10-11')], '2026-11-10')).not.toBeNull();
    expect(weighInFor([entry('weight', '2026-12-10')], '2026-11-10')).not.toBeNull();
    expect(weighInFor([entry('weight', '2026-10-10')], '2026-11-10')).toBeNull();
    expect(weighInFor([entry('weight', '2026-12-11')], '2026-11-10')).toBeNull();
  });

  it('picks the earlier one on a tie', () => {
    const entries = [entry('weight', '2026-11-12', 82), entry('weight', '2026-11-08', 80)];
    expect(weighInFor(entries, '2026-11-10')?.value).toBe(80);
  });

  it('ignores body fat entries', () => {
    expect(weighInFor([entry('bodyFat', '2026-11-10', 15)], '2026-11-10')).toBeNull();
  });
});

describe('calculatedShare', () => {
  it('scales a measured regular push-up by the study values', () => {
    expect(calculatedShare(60, 'pushUpFeet30')).toBe(66);
    expect(calculatedShare(60, 'pushUpKnees')).toBe(46);
    expect(calculatedShare(60, 'pushUp')).toBe(60);
  });

  it('has none for a pull-up', () => {
    expect(calculatedShare(60, 'pullUp')).toBeNull();
  });

  it('stays at most 100', () => {
    expect(calculatedShare(95, 'pushUpFeet60')).toBe(100);
  });
});

describe('measuredShare', () => {
  it('is the reading as a whole percentage of the weigh-in', () => {
    expect(measuredShare(48, 80)).toBe(60);
    expect(measuredShare(80, 80)).toBe(100);
    expect(measuredShare(0.4, 80)).toBe(1);
  });

  it('refuses a share under 1 % or over 100 %', () => {
    expect(measuredShare(0.3, 80)).toBeNull();
    expect(measuredShare(81, 80)).toBeNull();
    expect(measuredShare(80.3, 80)).toBeNull();
  });
});

describe('setLoadKg', () => {
  it('is the added weight with Weights', () => {
    expect(setLoadKg(WEIGHTS, 20, null)).toBe(20);
  });

  it('is the share of the weigh-in plus the added weight with Bodyweight', () => {
    expect(setLoadKg(bodyweight(64), 0, 80)).toBeCloseTo(51.2);
    expect(setLoadKg(bodyweight(64), 10, 80)).toBeCloseTo(61.2);
  });

  it('is unknown with Bodyweight and no weigh-in', () => {
    expect(setLoadKg(bodyweight(64), 10, null)).toBeNull();
  });
});

describe('regularPushUpShare', () => {
  it('is the share measured for the regular push-up', () => {
    expect(regularPushUpShare([WEIGHTS, bodyweight(61, 'measured', 'pushUp')])).toBe(61);
  });

  it('is none when the regular push-up was not measured', () => {
    expect(regularPushUpShare([bodyweight(64, 'study', 'pushUp')])).toBeNull();
    expect(regularPushUpShare([bodyweight(61, 'measured', 'pushUpKnees')])).toBeNull();
  });
});

describe('loadOf', () => {
  it('reads an exercise from before 11b-1 as Weights', () => {
    expect(loadOf({})).toEqual(WEIGHTS);
    expect(loadOf({ load: bodyweight(70) })).toEqual(bodyweight(70));
  });
});

describe('exerciseLoadSchema', () => {
  it('takes Weights and a Bodyweight share of 1–100', () => {
    expect(exerciseLoadSchema.safeParse(WEIGHTS).success).toBe(true);
    expect(exerciseLoadSchema.safeParse(bodyweight(1)).success).toBe(true);
    expect(exerciseLoadSchema.safeParse(bodyweight(100, 'study', 'pullUp')).success).toBe(true);
  });

  it('refuses 0, 101, a fraction and a Weights load with a share', () => {
    expect(exerciseLoadSchema.safeParse(bodyweight(0)).success).toBe(false);
    expect(exerciseLoadSchema.safeParse(bodyweight(101)).success).toBe(false);
    expect(exerciseLoadSchema.safeParse(bodyweight(64.5)).success).toBe(false);
    expect(exerciseLoadSchema.safeParse({ kind: 'weights', sharePct: 64 }).success).toBe(false);
  });
});
