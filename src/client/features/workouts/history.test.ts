import { describe, expect, it } from 'vitest';
import type { WorkoutRow } from '../../../shared/workouts.ts';
import {
  exerciseOptions,
  filterRows,
  historySearchSchema,
  routineKey,
  routineOptions,
  sortRows,
  spanFor,
} from './history.ts';

const TODAY = '2026-11-24';
const ALL = { from: null, to: null };
const PUSH = '00000000-0000-4000-8000-0000000000c1';
const PULL = '00000000-0000-4000-8000-0000000000c2';
const BENCH = '00000000-0000-4000-8000-0000000000e1';
const SQUAT = '00000000-0000-4000-8000-0000000000e2';
const ROW = '00000000-0000-4000-8000-0000000000e3';

const routines = [
  { id: PULL, name: 'Pull day' },
  { id: PUSH, name: 'Push day' },
];

function row(id: string, startedAt: string, more: Partial<WorkoutRow> = {}): WorkoutRow {
  return {
    id,
    startedAt,
    endedAt: new Date(Date.parse(startedAt) + 3_600_000).toISOString(),
    timezone: 'Europe/Amsterdam',
    routineId: null,
    routineName: null,
    exerciseCount: 1,
    setCount: 1,
    exerciseIds: [BENCH],
    volumeKg: 100,
    ...more,
  };
}

const ids = (rows: WorkoutRow[]) => rows.map((r) => r.id).join('');
const from = (id: string | null, name: string | null) => ({ routineId: id, routineName: name });

describe('sortRows', () => {
  const minutes = (start: string, n: number) => ({
    endedAt: new Date(Date.parse(start) + n * 60_000).toISOString(),
  });
  const [one, two, three, four] = [
    '2026-11-01T08:00:00Z',
    '2026-11-02T08:00:00Z',
    '2026-11-03T08:00:00Z',
    '2026-11-04T08:00:00Z',
  ] as const;
  const rows = [
    row('a', one, { ...minutes(one, 45), volumeKg: 900 }),
    row('b', two, { ...minutes(two, 60), volumeKg: 1000.5 }),
    row('c', three, { ...minutes(three, 45), volumeKg: 1000.5 }),
    row('d', four, { ...minutes(four, 30), volumeKg: 0 }),
  ];

  it.each([
    ['newest', 'dcba'],
    ['oldest', 'abcd'],
    ['longest', 'bcad'],
    ['volume', 'cbad'],
  ] as const)('%s first, equal ones newest first', (sort, order) => {
    expect(ids(sortRows(rows, sort))).toBe(order);
    expect(ids(sortRows([...rows].reverse(), sort))).toBe(order);
  });

  it('compares the moments, also written in another offset', () => {
    const list = [row('a', '2026-11-01T09:00:00+02:00'), row('b', '2026-11-01T08:00:00Z')];

    expect(ids(sortRows(list, 'newest'))).toBe('ba');
    expect(ids(sortRows(list, 'oldest'))).toBe('ab');
  });

  it('puts workouts of one moment by their id', () => {
    const list = [row('a', one), row('c', one), row('b', one)];

    expect(ids(sortRows(list, 'newest'))).toBe('cba');
    expect(ids(sortRows(list, 'oldest'))).toBe('abc');
  });

  it('compares the minutes that are shown, so seconds change nothing', () => {
    const list = [
      row('a', one, { endedAt: '2026-11-01T08:45:20Z' }),
      row('b', two, { endedAt: '2026-11-02T08:45:00Z' }),
    ];

    expect(ids(sortRows(list, 'longest'))).toBe('ba');
  });

  it('leaves the list it is given as it is', () => {
    sortRows(rows, 'volume');

    expect(ids(rows)).toBe('abcd');
  });
});

describe('spanFor', () => {
  it('is everything without a period', () => {
    expect(spanFor({}, TODAY)).toEqual(ALL);
  });

  it("is a period's span", () => {
    expect(spanFor({ period: 'month' }, TODAY)).toEqual({ from: '2026-11-01', to: '2026-11-31' });
    expect(spanFor({ period: 'year', from: '2020-01-01', to: '2020-01-02' }, TODAY)).toEqual({
      from: '2026-01-01',
      to: '2026-12-31',
    });
  });

  it('is a range as it was entered', () => {
    const range = { from: '2026-11-01', to: '2026-11-03' };
    expect(spanFor({ period: 'range', ...range }, TODAY)).toEqual(range);
  });

  it.each([
    [undefined, undefined],
    ['', '2026-11-03'],
    ['2026-11-03', '2026-11-01'],
    ['nonsense', '2026-11-03'],
  ])("is none for a range that isn't valid (%j until %j)", (start, to) => {
    expect(spanFor({ period: 'range', from: start, to }, TODAY)).toBeNull();
  });
});

describe('filterRows', () => {
  const rows = [
    row('a', '2026-10-31T22:30:00Z', { ...from(PUSH, 'Push day'), exerciseIds: [BENCH, SQUAT] }),
    row('b', '2026-11-01T23:30:00Z', { exerciseIds: [SQUAT] }),
    row('c', '2026-11-05T08:00:00Z', { ...from(null, 'Push day'), exerciseIds: [] }),
    row('d', '2026-11-06T08:00:00Z', from(PULL, 'Old name')),
  ];

  it('keeps everything without a filter', () => {
    expect(filterRows(rows, { span: ALL }, routines)).toEqual(rows);
  });

  it("keeps the days of a span, each workout on its own timezone's day", () => {
    // In Amsterdam a started on 31 October at 23:30, b on 2 November at 00:30.
    const within = (start: string, to: string) =>
      ids(filterRows(rows, { span: { from: start, to } }, routines));

    expect(within('2026-11-01', '2026-11-01')).toBe('');
    expect(within('2026-10-31', '2026-10-31')).toBe('a');
    expect(within('2026-11-02', '2026-11-05')).toBe('bc');
  });

  it("keeps nothing of a range that isn't valid", () => {
    expect(filterRows(rows, { span: null }, routines)).toEqual([]);
  });

  it('keeps one routine, whatever its name was, and not a deleted one of that name', () => {
    const only = (routine: string) => ids(filterRows(rows, { span: ALL, routine }, routines));

    expect(only(`id:${PULL}`)).toBe('d');
    expect(only(`id:${PUSH}`)).toBe('a');
    expect(only('name:Push day')).toBe('c');
    expect(only('free')).toBe('b');
    expect(only('id:unknown')).toBe('');
  });

  it('keeps the workouts with sets of an exercise', () => {
    const only = (exercise: string) => ids(filterRows(rows, { span: ALL, exercise }, routines));

    expect(only(SQUAT)).toBe('ab');
    expect(only(BENCH)).toBe('ad');
    expect(only(ROW)).toBe('');
  });

  it('keeps what every filter keeps', () => {
    const span = { from: '2026-11-01', to: null };
    expect(ids(filterRows(rows, { span, routine: 'free', exercise: SQUAT }, routines))).toBe('b');
    expect(ids(filterRows(rows, { span, routine: 'free', exercise: BENCH }, routines))).toBe('');
  });
});

describe('routineKey', () => {
  it('is free-form without a routine', () => {
    expect(routineKey(from(null, null), routines)).toBe('free');
  });

  it('is the name of a routine that is gone, here or on the server', () => {
    expect(routineKey(from(null, 'Push day'), routines)).toBe('name:Push day');
    expect(routineKey(from(PUSH, 'Push day'), [])).toBe('name:Push day');
  });

  it('is the routine itself while the routines are not known', () => {
    expect(routineKey(from(PUSH, 'Push day'), undefined)).toBe(`id:${PUSH}`);
  });

  it("can't be mistaken for free-form by its name", () => {
    expect(routineKey(from(null, 'free'), routines)).toBe('name:free');
  });
});

describe('routineOptions', () => {
  it('names each routine that has a workout, as it is called now, by name', () => {
    const rows = [
      row('a', '2026-11-01T08:00:00Z', from(PUSH, 'Chest day')),
      row('b', '2026-11-02T08:00:00Z', from(PULL, 'Pull day')),
      row('c', '2026-11-03T08:00:00Z', from(PUSH, 'Push day')),
      row('d', '2026-11-04T08:00:00Z'),
    ];
    const unused = { id: ROW, name: 'Leg day' };

    expect(routineOptions(rows, [...routines, unused])).toEqual([
      { key: `id:${PULL}`, name: 'Pull day', gone: false },
      { key: `id:${PUSH}`, name: 'Push day', gone: false },
    ]);
  });

  it('marks those that are gone, also one with the name of another', () => {
    const rows = [
      row('a', '2026-11-01T08:00:00Z', from(PUSH, 'Push day')),
      row('b', '2026-11-02T08:00:00Z', from(null, 'Push day')),
      row('c', '2026-11-03T08:00:00Z', from(null, 'arms')),
    ];

    expect(routineOptions(rows, routines)).toEqual([
      { key: 'name:arms', name: 'arms', gone: true },
      { key: `id:${PUSH}`, name: 'Push day', gone: false },
      { key: 'name:Push day', name: 'Push day', gone: true },
    ]);
  });

  it('uses the newest name while the routines are not known', () => {
    const rows = [
      row('a', '2026-11-01T08:00:00Z', from(PUSH, 'Chest day')),
      row('b', '2026-11-02T08:00:00Z', from(PUSH, 'Push day')),
    ];

    expect(routineOptions(rows, undefined)).toEqual([
      { key: `id:${PUSH}`, name: 'Push day', gone: false },
    ]);
  });
});

describe('exerciseOptions', () => {
  it('is the exercises that have sets in a workout, in their order', () => {
    const rows = [row('a', '2026-11-01T08:00:00Z', { exerciseIds: [SQUAT, BENCH] })];
    const list = [
      { id: BENCH, name: 'Bench press' },
      { id: ROW, name: 'Row' },
      { id: SQUAT, name: 'Squat' },
    ];

    expect(exerciseOptions(rows, list).map((e) => e.name)).toEqual(['Bench press', 'Squat']);
    expect(exerciseOptions(rows, undefined)).toEqual([]);
  });
});

describe('historySearchSchema', () => {
  it('keeps what means something', () => {
    const search = {
      sort: 'volume',
      period: 'range',
      from: '2026-11-01',
      to: '',
      routine: 'free',
      exercise: BENCH,
      open: true,
      show: 60,
    };

    expect(historySearchSchema.parse(search)).toEqual(search);
  });

  it('ignores what does not', () => {
    const search = {
      sort: 'shortest',
      period: 7,
      from: 2026,
      to: ['x'],
      routine: null,
      exercise: {},
      open: 'yes',
      show: -5,
      other: 1,
    };

    expect(Object.values(historySearchSchema.parse(search)).filter((v) => v !== undefined)).toEqual(
      [],
    );
  });
});
