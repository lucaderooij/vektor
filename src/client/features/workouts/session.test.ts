import { describe, expect, it } from 'vitest';
import type { PlannedSet } from '../../../shared/routines.ts';
import type { LastTime, WorkoutExercise } from '../../../shared/workouts.ts';
import {
  defaultOpen,
  isComplete,
  isTicked,
  nextExercise,
  nextSet,
  plannedAhead,
  progress,
} from './session.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

type Row = [weightKg: number, reps: number, rir: number | null];
type PlanRow = [weightKg: number | null, reps: number, rir: number | null];

const plan = (...rows: PlanRow[]): PlannedSet[] =>
  rows.map(([weightKg, reps, rir], n) => ({ id: id(500 + n), weightKg, reps, rir }));

/** An exercise with logged sets; planned when rows of a plan are given. */
function exercise(sets: Row[], planned: PlanRow[] = [], n = 1): WorkoutExercise {
  return {
    id: id(n),
    exerciseId: id(100 + n),
    name: `Exercise ${String(n)}`,
    position: n,
    sets: sets.map(([weightKg, reps, rir], position) => ({
      id: id(1000 * n + position),
      position,
      weightKg,
      reps,
      rir,
    })),
    plannedSets: plan(...planned),
  };
}

const lastTime = (...sets: Row[]): LastTime => ({
  exerciseId: id(101),
  workoutId: id(9),
  startedAt: '2026-11-21T08:00:00.000Z',
  timezone: 'Europe/Amsterdam',
  sets: sets.map(([weightKg, reps, rir]) => ({ weightKg, reps, rir })),
});

const values = ({
  weightKg,
  reps,
  rir,
}: {
  weightKg: number | null;
  reps: number;
  rir: number | null;
}) => [weightKg, reps, rir];
const next = (e: WorkoutExercise, last: LastTime | null = null) => values(nextSet(e, last));

describe('nextSet without a plan', () => {
  it('copies the previous set of this workout, whatever happened last time', () => {
    const e = exercise([
      [60, 10, 3],
      [62.5, 9, null],
    ]);
    expect(next(e, lastTime([80, 8, 2]))).toEqual([62.5, 9, null]);
  });

  it("starts a first set from last time's first set", () => {
    expect(next(exercise([]), lastTime([80, 8, 2], [85, 5, 0]))).toEqual([80, 8, 2]);
  });

  it('starts empty-handed without a last time', () => {
    expect(next(exercise([]))).toEqual([0, 8, null]);
  });

  it('is the same for a workout saved by a version without plans', () => {
    const { id: weId, exerciseId, name, position, sets } = exercise([[60, 10, 3]]);
    const e = { id: weId, exerciseId, name, position, sets };
    expect(next(e)).toEqual([60, 10, 3]);
    expect(plannedAhead(e, null)).toEqual([]);
  });
});

describe('nextSet with a plan', () => {
  const ramp: PlanRow[] = [
    [60, 12, 3],
    [70, 10, 2],
    [80, 8, 1],
  ];

  it('is what the plan says, whatever was done last time or today', () => {
    const last = lastTime([100, 5, 0]);
    expect(next(exercise([], ramp), last)).toEqual([60, 12, 3]);
    expect(next(exercise([[57.5, 11, 0]], ramp), last)).toEqual([70, 10, 2]);
  });

  it('copies the previous set once the plan is through', () => {
    const e = exercise(
      [
        [60, 12, 3],
        [70, 10, 2],
        [75, 7, null],
      ],
      ramp,
    );
    expect(next(e, lastTime([100, 5, 0]))).toEqual([75, 7, null]);
  });

  const open: PlanRow[] = [
    [null, 8, null],
    [null, 8, null],
    [null, 8, null],
  ];

  it("fills what it leaves open from last time's same set", () => {
    const last = lastTime([60, 10, 3], [70, 9, 2], [80, 6, null]);
    expect(next(exercise([], open), last)).toEqual([60, 8, 3]);
    expect(next(exercise([[60, 8, 3]], open), last)).toEqual([70, 8, 2]);
    expect(
      next(
        exercise(
          [
            [60, 8, 3],
            [70, 8, 2],
          ],
          open,
        ),
        last,
      ),
    ).toEqual([80, 8, null]);
  });

  it('carries on with a weight or effort changed today', () => {
    const last = lastTime([60, 10, 3], [70, 9, 2], [80, 6, 1]);
    expect(next(exercise([[62.5, 8, 3]], open), last)).toEqual([62.5, 8, 2]);
    expect(next(exercise([[60, 8, null]], open), last)).toEqual([70, 8, null]);
    expect(next(exercise([[60, 8, 1.5]], open), last)).toEqual([70, 8, 1.5]);
  });

  it("uses last time's last set when there were fewer", () => {
    const e = exercise([[80, 8, 2]], open);
    expect(next(e, lastTime([80, 10, 2]))).toEqual([80, 8, 2]);
  });

  it("starts at 0 kg and no effort without a last time, then copies today's", () => {
    expect(next(exercise([], open))).toEqual([0, 8, null]);
    expect(next(exercise([[40, 7, 2]], open))).toEqual([40, 8, 2]);
  });

  it("doesn't copy a planned warm-up into an open set", () => {
    const warmUp: PlanRow[] = [
      [40, 12, 5],
      [null, 8, null],
    ];
    const e = exercise([[40, 12, 5]], warmUp);
    expect(next(e, lastTime([80, 8, 2]))).toEqual([80, 8, 2]);
    expect(next(e)).toEqual([0, 8, null]);
  });

  it('keeps planned effort next to an open weight', () => {
    const e = exercise(
      [[85, 8, 4]],
      [
        [null, 8, 2],
        [null, 8, 1],
      ],
    );
    expect(next(e, lastTime([80, 8, 0], [80, 8, 0]))).toEqual([85, 8, 1]);
  });
});

describe('plannedAhead', () => {
  it('is the remaining planned sets, the one worked on first', () => {
    const e = exercise(
      [[60, 12, 3]],
      [
        [60, 12, 3],
        [70, 10, 2],
        [80, 8, 1],
      ],
    );
    expect(plannedAhead(e, null).map(values)).toEqual([
      [70, 10, 2],
      [80, 8, 1],
    ]);
  });

  it('shows the weights the next sets will start from, and only planned effort', () => {
    const open = exercise(
      [],
      [
        [null, 10, 2],
        [null, 8, null],
        [null, 8, null],
      ],
    );
    expect(plannedAhead(open, lastTime([60, 10, 3], [70, 9, 2])).map(values)).toEqual([
      [60, 10, 2],
      [70, 8, null],
      [70, 8, null],
    ]);
    const heavier = exercise(
      [[65, 10, 2]],
      [
        [null, 10, 2],
        [null, 8, null],
        [null, 8, null],
      ],
    );
    expect(plannedAhead(heavier, lastTime([60, 10, 3], [70, 9, 2])).map(values)).toEqual([
      [65, 8, null],
      [65, 8, null],
    ]);
  });

  it('leaves the weight open when nothing is known', () => {
    const e = exercise([], [[null, 8, null]]);
    expect(plannedAhead(e, null).map(values)).toEqual([[null, 8, null]]);
  });

  it('is empty once the plan is through', () => {
    const e = exercise(
      [
        [80, 8, 2],
        [80, 8, 2],
      ],
      [[80, 8, 2]],
    );
    expect(plannedAhead(e, null)).toEqual([]);
  });
});

describe('done', () => {
  const two: PlanRow[] = [
    [80, 8, 2],
    [80, 8, 2],
  ];

  it('is when all planned sets are logged, and no longer when one is deleted', () => {
    expect(isComplete(exercise([[80, 8, 2]], two))).toBe(false);
    expect(
      isComplete(
        exercise(
          [
            [80, 8, 2],
            [80, 7, 1],
          ],
          two,
        ),
      ),
    ).toBe(true);
    expect(
      isComplete(
        exercise(
          [
            [80, 8, 2],
            [80, 7, 1],
            [80, 6, 0],
          ],
          two,
        ),
      ),
    ).toBe(true);
  });

  it('ticks a planned exercise when complete, another from its first set', () => {
    expect(isTicked(exercise([[80, 8, 2]], two))).toBe(false);
    expect(
      isTicked(
        exercise(
          [
            [80, 8, 2],
            [80, 8, 2],
          ],
          two,
        ),
      ),
    ).toBe(true);
    expect(isTicked(exercise([]))).toBe(false);
    expect(isTicked(exercise([[80, 8, 2]]))).toBe(true);
    expect(isComplete(exercise([[80, 8, 2]]))).toBe(false);
  });
});

describe('progress', () => {
  it('counts the logged of the planned sets, at most all of them', () => {
    const list = [
      exercise(
        [
          [80, 8, 2],
          [80, 8, 2],
        ],
        [[80, 8, 2]],
        1,
      ),
      exercise([[60, 8, 2]], [], 2),
      exercise(
        [[50, 8, 2]],
        [
          [50, 8, 2],
          [50, 8, 2],
          [50, 8, 2],
        ],
        3,
      ),
    ];
    expect(progress(list)).toEqual([
      { id: id(1), done: 1, total: 1 },
      { id: id(3), done: 1, total: 3 },
    ]);
  });

  it('is empty in a free-form workout', () => {
    expect(progress([exercise([[80, 8, 2]])])).toEqual([]);
  });
});

describe('which exercise is open', () => {
  const done = (n: number) => exercise([[80, 8, 2]], [[80, 8, 2]], n);
  const todo = (n: number) => exercise([], [[80, 8, 2]], n);
  const free = (n: number) => exercise([], [], n);
  const openId = (list: WorkoutExercise[]) => defaultOpen(list)?.id ?? null;
  const nextId = (list: WorkoutExercise[], after: number) =>
    nextExercise(list, id(after))?.id ?? null;

  it('is the first with planned sets left', () => {
    expect(openId([done(1), todo(2), todo(3)])).toBe(id(2));
  });

  it('is the last one without any left, and in a free-form workout', () => {
    expect(openId([done(1), done(2)])).toBe(id(2));
    expect(openId([done(1), free(2)])).toBe(id(2));
    expect(openId([free(1), free(2)])).toBe(id(2));
    expect(openId([])).toBeNull();
  });

  it('goes on to the next with planned sets left, then from the top', () => {
    expect(nextId([todo(1), done(2), free(3), done(4), todo(5)], 2)).toBe(id(5));
    expect(nextId([todo(1), done(2), done(3)], 3)).toBe(id(1));
  });

  it('has nowhere to go when nothing else is left', () => {
    expect(nextId([done(1), todo(2), free(3)], 2)).toBeNull();
    expect(nextId([done(1), done(2)], 1)).toBeNull();
  });
});
