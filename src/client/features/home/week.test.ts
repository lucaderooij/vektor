import { describe, expect, it } from 'vitest';
import type { Routine } from '../../../shared/routines.ts';
import type { Schedule } from '../../../shared/schedule.ts';
import type { LastTime, WorkoutDetail } from '../../../shared/workouts.ts';
import {
  completedOn,
  homeWeek,
  nextSession,
  startChoices,
  todayRows,
  totals,
  weekOf,
} from './week.ts';

const TUESDAY = '2026-11-24';
const BENCH = 'exercise-bench';
const SQUAT = 'exercise-squat';

type PlanRow = [weightKg: number | null, reps: number];
type SetRow = [weightKg: number, reps: number];

const on = (...days: number[]): Schedule => ({ kind: 'weekdays', days });

function routine(
  name: string,
  schedule: Schedule,
  plan: Record<string, PlanRow[]> = { [BENCH]: [[80, 8]] },
): Routine {
  return {
    id: `routine-${name}`,
    name,
    schedule,
    exercises: Object.entries(plan).map(([exerciseId, sets], position) => ({
      id: `${name}-${exerciseId}`,
      exerciseId,
      name: exerciseId,
      position,
      sets: sets.map(([weightKg, reps], n) => ({
        id: `${name}-${String(n)}`,
        weightKg,
        reps,
        rir: null,
      })),
    })),
  };
}

let count = 0;

function workout(
  startedAt: string,
  content: Record<string, { sets?: SetRow[]; plan?: PlanRow[] }> = { [BENCH]: { sets: [[80, 8]] } },
  // A routine's name alone: that of one deleted since.
  from: { routine?: Routine | string; timezone?: string } = {},
): WorkoutDetail {
  count += 1;
  const id = `workout-${String(count)}`;
  return {
    id,
    startedAt,
    endedAt: new Date(Date.parse(startedAt) + 3_600_000).toISOString(),
    timezone: from.timezone ?? 'Europe/Amsterdam',
    routine:
      from.routine === undefined
        ? null
        : typeof from.routine === 'string'
          ? { id: null, name: from.routine }
          : { id: from.routine.id, name: from.routine.name },
    exercises: Object.entries(content).map(([exerciseId, { sets = [], plan = [] }], position) => ({
      id: `${id}-${exerciseId}`,
      exerciseId,
      name: exerciseId,
      position,
      sets: sets.map(([weightKg, reps], n) => ({
        id: `${id}-${String(n)}`,
        position: n,
        weightKg,
        reps,
        rir: null,
      })),
      plannedSets: plan.map(([weightKg, reps], n) => ({
        id: `${id}-p${String(n)}`,
        weightKg,
        reps,
        rir: null,
      })),
    })),
  };
}

const lastTime = (exerciseId: string, ...sets: SetRow[]): LastTime => ({
  exerciseId,
  workoutId: 'workout-before',
  startedAt: '2026-11-20T08:00:00.000Z',
  timezone: 'Europe/Amsterdam',
  sets: sets.map(([weightKg, reps]) => ({ weightKg, reps, rir: null })),
});

const week = (routines: Routine[], workouts: WorkoutDetail[], today = TUESDAY) =>
  homeWeek(today, routines, workouts);

/** Per day: what is planned ("Push", with a + when done) and, after a |, the other workouts. */
const shown = (days: ReturnType<typeof homeWeek>) =>
  Object.fromEntries(
    days
      .filter((day) => day.sessions.length + day.others.length > 0)
      .map((day) => [
        day.date.slice(8),
        [
          day.sessions.map((s) => `${s.routine.name}${s.workout ? '+' : ''}`).join(', '),
          day.others.map((w) => w.routine?.name ?? 'free').join(', '),
        ].join('|'),
      ]),
  );

describe('weekOf', () => {
  it.each([
    ['a Tuesday', TUESDAY, '2026-11-23', '2026-11-29'],
    ['a Monday', '2026-11-23', '2026-11-23', '2026-11-29'],
    ['a Sunday, which ends its week', '2026-11-29', '2026-11-23', '2026-11-29'],
    ["the year's end", '2026-12-31', '2026-12-28', '2027-01-03'],
    ['the day summer time starts', '2026-03-29', '2026-03-23', '2026-03-29'],
  ])('is Monday to Sunday around %s', (_, today, first, last) => {
    const days = weekOf(today);
    expect(new Set(days).size).toBe(7);
    expect([days[0], days[6], days.length]).toEqual([first, last, 7]);
  });
});

describe('homeWeek', () => {
  it('puts each planned session on its days', () => {
    const push = routine('Push', on(1, 4));
    const run = routine('Run', { kind: 'interval', everyDays: 3, startDate: '2026-11-25' });

    expect(shown(week([push, run], []))).toEqual({
      '23': 'Push|',
      '25': 'Run|',
      '26': 'Push|',
      '28': 'Run|',
    });
  });

  it('leaves out a routine that does not repeat or has no exercises', () => {
    const loose = routine('Loose', { kind: 'none' });
    const empty = routine('Empty', on(2), {});

    expect(shown(week([loose, empty], []))).toEqual({});
  });

  it('keeps the routines in their order on a day', () => {
    expect(shown(week([routine('Legs', on(2)), routine('Push', on(2))], []))).toEqual({
      '24': 'Legs, Push|',
    });
  });

  it('counts a session as done by a workout from its routine on that day only', () => {
    const push = routine('Push', on(1, 2, 4));
    const legs = routine('Legs', on(2));
    const done = workout('2026-11-24T16:00:00.000Z', undefined, { routine: push });

    expect(shown(week([legs, push], [done]))).toEqual({
      '23': 'Push|',
      '24': 'Legs, Push+|',
      '26': 'Push|',
    });
  });

  it('leaves the session of a missed day open when it is done on another day', () => {
    const push = routine('Push', on(1));
    const late = workout('2026-11-24T16:00:00.000Z', undefined, { routine: push });

    expect(shown(week([push], [late]))).toEqual({ '23': 'Push|', '24': '|Push' });
  });

  it('gives the session the first of two workouts from its routine', () => {
    const push = routine('Push', on(2));
    const first = workout('2026-11-24T08:00:00.000Z', undefined, { routine: push });
    const second = workout('2026-11-24T18:00:00.000Z', undefined, { routine: push });

    const day = week([push], [second, first])[1];

    expect(day?.sessions[0]?.workout).toBe(first);
    expect(day?.others).toEqual([second]);
  });

  it('shows free-form workouts and those of a deleted routine beside the plan', () => {
    const push = routine('Push', on(2));
    const deleted = workout('2026-11-24T08:00:00.000Z', undefined, { routine: 'Old push' });
    const free = workout('2026-11-24T09:00:00.000Z');

    expect(shown(week([push], [deleted, free]))).toEqual({ '24': 'Push|Old push, free' });
  });

  it('puts a workout on its date in its own timezone, as History shows it', () => {
    // 23:30 UTC on the 24th is the 25th in Tokyo and still the 24th in New York.
    const at = '2026-11-24T23:30:00.000Z';
    const days = week(
      [],
      [
        workout(at, undefined, { timezone: 'Asia/Tokyo', routine: 'Tokyo' }),
        workout(at, undefined, { timezone: 'America/New_York', routine: 'New York' }),
        workout(at, undefined, { timezone: 'Nowhere/At_All', routine: 'Unknown' }),
      ],
    );

    expect(shown(days)).toEqual({ '24': '|New York, Unknown', '25': '|Tokyo' });
  });

  it('leaves out the weeks around it', () => {
    const before = workout('2026-11-22T12:00:00.000Z');
    const after = workout('2026-11-30T12:00:00.000Z');

    expect(shown(week([], [before, after]))).toEqual({});
  });
});

describe('completedOn', () => {
  it('lists a day in the order it was trained', () => {
    const push = routine('Push', on(2));
    const free = workout('2026-11-24T08:00:00.000Z');
    const planned = workout('2026-11-24T18:00:00.000Z', undefined, { routine: push });

    expect(week([push], [free, planned]).map(completedOn)).toEqual([
      [],
      [free, planned],
      [],
      [],
      [],
      [],
      [],
    ]);
  });
});

describe('todayRows', () => {
  const names = ['Push', 'Pull', 'Legs', 'Arms'];
  const planned = (count: number) => names.slice(0, count).map((name) => routine(name, on(2)));
  const at = (hour: number, from?: Routine) =>
    workout(`2026-11-24T${String(hour).padStart(2, '0')}:00:00.000Z`, undefined, {
      ...(from && { routine: from }),
    });
  const rows = (routines: Routine[], workouts: WorkoutDetail[]) => {
    const tuesday = week(routines, workouts)[1];
    if (!tuesday) throw new Error('No Tuesday');
    const { planned: open, completed } = todayRows(tuesday);
    return { open: open.map((s) => s.routine.name), completed };
  };

  it('is the three trained last, newest first, with nothing planned', () => {
    const [first, third, second, fourth] = [at(6), at(10), at(8), at(12)];

    expect(rows([], [first, third, second, fourth, workout('2026-11-23T12:00:00.000Z')])).toEqual({
      open: [],
      completed: [fourth, third, second],
    });
  });

  it('has at most three, those still to do first', () => {
    const [first, second, third] = [at(6), at(8), at(10)];
    const done = [first, second, third];

    expect(rows(planned(1), done)).toEqual({ open: ['Push'], completed: [third, second] });
    expect(rows(planned(2), done)).toEqual({ open: ['Push', 'Pull'], completed: [third] });
    expect(rows(planned(3), done)).toEqual({ open: ['Push', 'Pull', 'Legs'], completed: [] });
    expect(rows(planned(4), done)).toEqual({ open: ['Push', 'Pull', 'Legs'], completed: [] });
  });

  it('counts a planned session that is done as completed', () => {
    const [push] = planned(1);
    const session = at(9, push);
    const other = at(7);

    expect(rows(planned(2), [session, other])).toEqual({
      open: ['Pull'],
      completed: [session, other],
    });
  });
});

describe('totals', () => {
  it('is nothing without workouts and plans', () => {
    expect(totals(week([], []), [])).toEqual({
      workouts: { done: 0, planned: 0 },
      volumeKg: { done: 0, planned: 0 },
      uncounted: 0,
    });
  });

  it('counts every workout, also free-form, against the planned sessions', () => {
    const push = routine('Push', on(1));
    const planned = workout('2026-11-23T08:00:00.000Z', undefined, { routine: push });
    const free = workout('2026-11-24T08:00:00.000Z');

    expect(totals(week([push], [planned, free]), []).workouts).toEqual({ done: 2, planned: 1 });
  });

  it('adds up weight × reps of every set; bodyweight adds nothing', () => {
    const first = workout('2026-11-23T08:00:00.000Z', {
      [BENCH]: {
        sets: [
          [80, 8],
          [80, 8],
        ],
      },
      [SQUAT]: { sets: [[0, 12]] },
    });
    const second = workout('2026-11-24T08:00:00.000Z', { [BENCH]: { sets: [[20.5, 10]] } });

    expect(totals(week([], [first, second]), []).volumeKg).toEqual({ done: 1485, planned: 0 });
  });

  it('plans an open session from its routine, once per day', () => {
    const push = routine('Push', on(1, 4), {
      [BENCH]: [
        [80, 8],
        [80, 6],
      ],
    });

    expect(totals(week([push], []), [])).toEqual({
      workouts: { done: 0, planned: 2 },
      volumeKg: { done: 0, planned: 2240 },
      uncounted: 0,
    });
  });

  it('plans a done session from the plan its workout kept, not from the changed routine', () => {
    const push = routine('Push', on(1), { [BENCH]: [[200, 1]] });
    const done = workout(
      '2026-11-23T08:00:00.000Z',
      { [BENCH]: { sets: [[75, 8]], plan: [[80, 8]] } },
      { routine: push },
    );

    expect(totals(week([push], [done]), []).volumeKg).toEqual({ done: 600, planned: 640 });
  });

  it("fills an open weight from last time's same set, or its last one", () => {
    const push = routine('Push', on(4), {
      [BENCH]: [
        [null, 10],
        [null, 10],
        [null, 10],
      ],
    });

    const result = totals(week([push], []), [lastTime(BENCH, [60, 5], [70, 5])]);

    expect(result.volumeKg.planned).toBe(600 + 700 + 700);
    expect(result.uncounted).toBe(0);
  });

  it('fills an open weight of a done session with what was lifted, without sets from last time', () => {
    const push = routine('Push', on(1));
    const done = workout(
      '2026-11-23T08:00:00.000Z',
      {
        [BENCH]: {
          sets: [[62.5, 4]],
          plan: [
            [null, 10],
            [null, 10],
          ],
        },
        [SQUAT]: { plan: [[null, 5]] },
      },
      { routine: push },
    );

    const result = totals(week([push], [done]), [
      lastTime(BENCH, [60, 5]),
      lastTime(SQUAT, [100, 5]),
    ]);

    expect(result.volumeKg).toEqual({ done: 250, planned: 625 + 625 + 500 });
  });

  it('counts the planned sets whose weight is not known', () => {
    const push = routine('Push', on(1, 4), {
      [BENCH]: [
        [80, 8],
        [null, 8],
      ],
      [SQUAT]: [[null, 5]],
    });

    expect(totals(week([push], []), [])).toMatchObject({
      volumeKg: { planned: 1280 },
      uncounted: 4,
    });
  });
});

describe('nextSession', () => {
  const push = routine('Push', on(2, 5));
  const legs = routine('Legs', on(4));

  it('is on the first planned day after today', () => {
    expect(nextSession(TUESDAY, [push, legs])).toEqual({ routine: legs, date: '2026-11-26' });
  });

  it('can be in a later week', () => {
    expect(nextSession('2026-11-27', [push])).toEqual({ routine: push, date: '2026-12-01' });
  });

  it('is the first in order when two share the day', () => {
    const arms = routine('Arms', on(4));
    expect(nextSession(TUESDAY, [arms, legs])?.routine).toBe(arms);
  });

  it('skips routines without exercises or repeat', () => {
    const empty = routine('Empty', on(3), {});
    const loose = routine('Loose', { kind: 'none' });

    expect(nextSession(TUESDAY, [empty, loose])).toBeNull();
  });
});

describe('startChoices', () => {
  it("is today's sessions still to do, then every other routine with exercises", () => {
    const push = routine('Push', on(2));
    const legs = routine('Legs', on(2));
    const pull = routine('Pull', on(3));
    const empty = routine('Empty', on(2), {});
    const routines = [empty, legs, pull, push];
    const done = workout('2026-11-24T08:00:00.000Z', undefined, { routine: legs });

    const today = week(routines, [done])[1];

    expect(today && startChoices(today, routines)).toEqual({
      planned: [push],
      others: [legs, pull],
    });
  });
});
