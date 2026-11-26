import { describe, expect, it } from 'vitest';
import type { Lift, WorkoutRow } from '../../../shared/workouts.ts';
import { badgesOf, earnedCount, latest, recentBadges, type Badge } from './badges.ts';

const BENCH = '00000000-0000-4000-8000-0000000000e1';
const PULL_UP = '00000000-0000-4000-8000-0000000000e2';

let n = 0;

interface Options {
  minutes?: number;
  volumeKg?: number;
}

/** A completed workout on a day of November 2026 (or later, from 31), in Tokyo. */
function workout(
  day: number,
  lifts: [exerciseId: string, ...sets: Lift['sets']][] = [],
  { minutes = 60, volumeKg = 0 }: Options = {},
): WorkoutRow {
  n++;
  const start = Date.UTC(2026, 10, day, 8);
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    startedAt: new Date(start).toISOString(),
    endedAt: new Date(start + minutes * 60_000).toISOString(),
    timezone: 'Asia/Tokyo',
    routineId: null,
    routineName: null,
    exerciseCount: lifts.length,
    setCount: 1,
    exerciseIds: lifts.map(([exerciseId]) => exerciseId),
    lifts: lifts.map(([exerciseId, ...sets]) => ({ exerciseId, sets })),
    volumeKg,
  };
}

const days = (count: number, options?: Options) =>
  Array.from({ length: count }, (_, i) => workout(i + 1, [], options));

function badge(rows: WorkoutRow[], key: string): Badge {
  const found = badgesOf(rows)?.find((b) => b.key === key);
  if (!found) throw new Error(`no badge ${key}`);
  return found;
}

/** The day of the month each tier was reached on, or null. */
const reachedOn = (b: Badge) =>
  b.reached.map((r) => (r === null ? null : Number(r.startedAt.slice(8, 10))));

describe('badgesOf', () => {
  it('is not known without rows, or with rows from before what was lifted was in them', () => {
    expect(badgesOf(undefined)).toBeUndefined();
    const old = workout(1);
    delete old.lifts;
    expect(badgesOf([old])).toBeUndefined();
  });

  it('has the totals badges in order, none reached, without workouts', () => {
    const badges = badgesOf([]) ?? [];
    expect(badges.map((b) => b.key)).toEqual(['workouts', 'volume', 'time', 'beaten']);
    expect(badges.every((b) => earnedCount(b) === 0 && latest(b) === null)).toBe(true);
  });

  it('reaches a workouts tier in the workout that gets to it', () => {
    const b = badge(days(10), 'workouts');
    expect(b.tiers).toEqual([1, 10, 25, 50, 100, 250, 500, 1000]);
    expect(b.amount).toBe(10);
    expect(reachedOn(b).slice(0, 3)).toEqual([1, 10, null]);
    expect(earnedCount(b)).toBe(2);
    expect(latest(b)?.startedAt.slice(8, 10)).toBe('10');
  });

  it('reaches two volume tiers in one big workout, both on its date', () => {
    const b = badge(
      [workout(1, [], { volumeKg: 9000 }), workout(2, [], { volumeKg: 45_000 })],
      'volume',
    );
    expect(b.tiers.slice(0, 3)).toEqual([10_000, 50_000, 100_000]);
    expect(b.amount).toBe(54_000);
    expect(reachedOn(b).slice(0, 3)).toEqual([2, 2, null]);
  });

  it('counts the time in minutes towards hours', () => {
    const b = badge(days(10, { minutes: 61 }), 'time');
    expect(b.tiers[0]).toBe(600);
    expect(b.amount).toBe(610);
    // 9 × 61 = 549 minutes, 10 × 61 = 610.
    expect(reachedOn(b)[0]).toBe(10);
  });

  describe('records beaten', () => {
    const beaten = (rows: WorkoutRow[]) => badge(rows, 'beaten').amount;

    it('beats none in the first workout with an exercise', () => {
      expect(
        beaten([
          workout(1, [
            [BENCH, [80, 5]],
            [PULL_UP, [0, 10]],
          ]),
        ]),
      ).toBe(0);
    });

    it('beats with more weight, or as much for more reps, and not with as much', () => {
      expect(beaten([workout(1, [[BENCH, [80, 5]]]), workout(2, [[BENCH, [82.5, 1]]])])).toBe(1);
      expect(beaten([workout(1, [[BENCH, [80, 5]]]), workout(2, [[BENCH, [80, 6]]])])).toBe(1);
      expect(beaten([workout(1, [[BENCH, [80, 5]]]), workout(2, [[BENCH, [80, 5]]])])).toBe(0);
      expect(beaten([workout(1, [[BENCH, [80, 5]]]), workout(2, [[BENCH, [77.5, 12]]])])).toBe(0);
    });

    it('beats with more reps at bodyweight', () => {
      expect(beaten([workout(1, [[PULL_UP, [0, 10]]]), workout(2, [[PULL_UP, [0, 11]]])])).toBe(1);
    });

    it('sets a first record of the other kind without beating one', () => {
      expect(beaten([workout(1, [[PULL_UP, [0, 10]]]), workout(2, [[PULL_UP, [5, 3]]])])).toBe(0);
    });

    it('counts an exercise once per workout, and each exercise apart', () => {
      const rows = [
        workout(1, [
          [BENCH, [80, 5]],
          [PULL_UP, [0, 10]],
        ]),
        workout(2, [
          [BENCH, [82.5, 5], [85, 3]],
          [PULL_UP, [0, 12], [10, 1]],
        ]),
      ];
      expect(beaten(rows)).toBe(2);
      expect(reachedOn(badge(rows, 'beaten'))[0]).toBe(2);
    });
  });

  describe('stronger', () => {
    const key = `stronger:${BENCH}`;

    it('has no start in a workout where nothing of the exercise was lifted', () => {
      const rows = [workout(1, [[BENCH]]), workout(2, [[BENCH, [80, 5]]])];
      expect(badge(rows, `stronger:${BENCH}`).base).toEqual({ value: 80, unit: 'kg' });
    });

    it('is there for each exercise done, in the order they were first done', () => {
      const rows = [workout(1, [[PULL_UP, [0, 10]]]), workout(2, [[BENCH, [80, 5]]])];
      expect(
        badgesOf(rows)
          ?.map((b) => b.key)
          .slice(4),
      ).toEqual([`stronger:${PULL_UP}`, `stronger:${BENCH}`]);
      expect(badge(rows, key).exerciseId).toBe(BENCH);
    });

    it('needs at least 10, 25, 50 and 100 % more weight than the first workout heaviest', () => {
      const first = workout(1, [[BENCH, [60, 10], [82.5, 3]]]);
      const b = badge([first, workout(2, [[BENCH, [90.5, 3]]])], key);
      expect(b.base).toEqual({ value: 82.5, unit: 'kg' });
      expect(b.tiers).toEqual([90.75, 103.125, 123.75, 165]);
      expect(b.amount).toBe(90.5);
      expect(earnedCount(b)).toBe(0);

      const later = badge(
        [first, workout(2, [[BENCH, [90.5, 3]]]), workout(3, [[BENCH, [90.75, 1]]])],
        key,
      );
      expect(reachedOn(later)).toEqual([3, null, null, null]);
    });

    it('ignores sets with bodyweight alone when the first workout had weight', () => {
      const b = badge(
        [workout(1, [[PULL_UP, [10, 5]]]), workout(2, [[PULL_UP, [0, 20]]])],
        `stronger:${PULL_UP}`,
      );
      expect(b.base).toEqual({ value: 10, unit: 'kg' });
      expect(b.amount).toBe(10);
    });

    it('counts reps with bodyweight alone, rounded up, when the first workout had no weight', () => {
      const rows = [
        workout(1, [[PULL_UP, [0, 8], [0, 7]]]),
        workout(2, [[PULL_UP, [20, 9]]]),
        workout(3, [[PULL_UP, [0, 9]]]),
      ];
      const b = badge(rows, `stronger:${PULL_UP}`);
      expect(b.base).toEqual({ value: 8, unit: 'reps' });
      // 8.8, 10, 12 and 16 reps.
      expect(b.tiers).toEqual([9, 10, 12, 16]);
      expect(b.amount).toBe(9);
      expect(reachedOn(b)).toEqual([3, null, null, null]);
    });
  });
});

describe('recentBadges', () => {
  it('has the badges with the newest tiers first, ties in their order, and none unearned', () => {
    // Too short for an hours tier.
    const rows = [
      workout(1, [[BENCH, [80, 5]]], { volumeKg: 10_000, minutes: 30 }),
      workout(2, [[BENCH, [90, 5]]], { minutes: 30 }),
      ...Array.from({ length: 8 }, (_, i) => workout(i + 3, [], { minutes: 30 })),
    ];
    // Workouts tier 2 on the 10th; beaten and stronger on the 2nd; volume on the 1st.
    expect(recentBadges(badgesOf(rows) ?? [], 3).map((b) => b.key)).toEqual([
      'workouts',
      'beaten',
      `stronger:${BENCH}`,
    ]);
    expect(recentBadges(badgesOf(rows) ?? [], 9).map((b) => b.key)).toEqual([
      'workouts',
      'beaten',
      `stronger:${BENCH}`,
      'volume',
    ]);
  });
});
