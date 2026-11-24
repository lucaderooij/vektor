import { describe, expect, it } from 'vitest';
import type { TotalsPeriod } from '../../../shared/settings.ts';
import type { WorkoutRow } from '../../../shared/workouts.ts';
import {
  dateText,
  firstDay,
  monthText,
  rangeFor,
  rangeProblem,
  rangeText,
  spanOf,
  type Span,
} from '../workouts/period.ts';
import { totalsIn } from './totals.ts';

const TODAY = '2026-11-24';
const ALL: Span = { from: null, to: null };

function workout(
  startedAt: string,
  seconds = 3600,
  volumeKg = 100,
  timezone = 'Europe/Amsterdam',
): WorkoutRow {
  return {
    id: startedAt,
    startedAt,
    endedAt: new Date(Date.parse(startedAt) + seconds * 1000).toISOString(),
    timezone,
    routineId: null,
    routineName: null,
    exerciseCount: 1,
    setCount: 1,
    exerciseIds: [],
    volumeKg,
  };
}

/** The days of these on which a workout at noon is in the span. */
const within = (span: Span, days: string[]) =>
  days.filter((day) => totalsIn(span, [workout(`${day}T11:00:00Z`)]).workouts === 1);

const count = (period: TotalsPeriod, workouts: WorkoutRow[], today = TODAY) =>
  totalsIn(spanOf(period, today), workouts).workouts;

describe('totalsIn', () => {
  it('is nothing without workouts, and no average', () => {
    expect(totalsIn(ALL, [])).toEqual({ minutes: 0, workouts: 0, volumeKg: 0, averageKg: null });
  });

  it('adds up time, workouts and volume, and averages over every workout', () => {
    const list = [
      workout('2026-11-20T08:00:00Z', 3600, 1140),
      // Bodyweight only.
      workout('2026-11-23T08:00:00Z', 2700, 0),
      workout('2026-11-24T08:00:00Z', 600, 412.5),
    ];

    expect(totalsIn(ALL, list)).toEqual({
      minutes: 115,
      workouts: 3,
      volumeKg: 1552.5,
      averageKg: 517.5,
    });
  });

  it('averages only over the workouts in the span', () => {
    const list = [
      workout('2026-10-20T08:00:00Z', 3600, 9000),
      workout('2026-11-20T08:00:00Z', 3600, 1000),
    ];

    expect(totalsIn(spanOf('month', TODAY), list).averageKg).toBe(1000);
  });

  it("rounds each workout's time, so it is what History adds up to", () => {
    const list = [workout('2026-11-20T08:00:00Z', 1770), workout('2026-11-21T08:00:00Z', 1770)];

    expect(totalsIn(ALL, list).minutes).toBe(60);
  });

  it('takes no time off for an end before the start', () => {
    const list = [workout('2026-11-20T08:00:00Z', -3600), workout('2026-11-21T08:00:00Z', 600)];

    expect(totalsIn(ALL, list).minutes).toBe(10);
  });

  it('counts both days of a range, also around 29 February', () => {
    const days = ['2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01', '2028-03-02'];

    expect(within({ from: '2028-02-28', to: '2028-03-01' }, days)).toEqual(days.slice(1, 4));
    expect(within({ from: '2028-02-29', to: '2028-02-29' }, days)).toEqual(['2028-02-29']);
  });

  it("puts a workout on its own timezone's day", () => {
    // 1 November, 00:30 in Amsterdam; 1 January 2027, 08:30 in Tokyo.
    const november = workout('2026-10-31T23:30:00Z');
    const newYear = workout('2026-12-31T23:30:00Z', 3600, 100, 'Asia/Tokyo');

    expect(count('month', [november])).toBe(1);
    expect(count('month', [november], '2026-10-31')).toBe(0);
    expect(count('year', [newYear], '2027-01-01')).toBe(1);
    expect(count('year', [newYear], '2026-12-31')).toBe(0);
    const day = (date: string) => ({ from: date, to: date });
    expect(totalsIn(day('2026-11-01'), [november]).workouts).toBe(1);
    expect(totalsIn(day('2026-10-31'), [november]).workouts).toBe(0);
  });

  it('counts an unknown timezone as UTC', () => {
    const list = [workout('2026-10-31T23:30:00Z', 3600, 100, 'Mars/Olympus')];

    expect([count('month', list), count('month', list, '2026-10-31')]).toEqual([0, 1]);
  });
});

describe('spanOf', () => {
  it('is everything for all time', () => {
    expect(within(spanOf('all', TODAY), ['2000-01-01', '2026-11-24', '2027-01-01'])).toHaveLength(
      3,
    );
  });

  it('is the year and the month of today, to their last days', () => {
    const days = ['2025-11-24', '2025-12-31', '2026-01-01', '2026-12-31', '2027-01-01'];
    expect(within(spanOf('year', TODAY), days)).toEqual(['2026-01-01', '2026-12-31']);

    const around = ['2025-11-24', '2026-10-31', '2026-11-01', '2026-11-30', '2026-12-01'];
    expect(within(spanOf('month', TODAY), around)).toEqual(['2026-11-01', '2026-11-30']);
  });

  it('is today and the 29 days before it for the last 30 days', () => {
    const days = ['2026-10-25', '2026-10-26', '2026-11-24'];
    expect(within(spanOf('days30', TODAY), days)).toEqual(['2026-10-26', '2026-11-24']);

    const leap = ['2028-01-31', '2028-02-01', '2028-02-29', '2028-03-01'];
    expect(within(spanOf('days30', '2028-03-01'), leap)).toEqual(leap.slice(1));
  });

  it('leaves out no workout of a timezone where it is already tomorrow', () => {
    expect(count('days30', [workout('2026-11-24T16:00:00Z', 3600, 100, 'Asia/Tokyo')])).toBe(1);
  });
});

describe('rangeProblem', () => {
  it.each([
    ['2026-11-01', '2026-11-24', null],
    ['2026-11-24', '2026-11-24', null],
    ['2000-01-01', '2100-12-31', null],
    ['2026-11-24', '2026-11-23', 'order'],
    ['', '2026-11-24', 'date'],
    ['2026-11-01', '', 'date'],
    ['1999-12-31', '2026-11-24', 'date'],
    ['2026-11-01', '2101-01-01', 'date'],
    ['2026-02-30', '2026-11-24', 'date'],
  ] as const)('of %j until %j: %j', (from, to, problem) => {
    expect(rangeProblem({ from, to })).toBe(problem);
  });
});

describe('rangeFor', () => {
  it.each([
    ['all', '2025-11-22', '2025-11-22'],
    ['all', null, '2026-11-24'],
    // In a timezone where it is already tomorrow.
    ['all', '2026-11-25', '2026-11-24'],
    ['year', '2025-11-22', '2026-01-01'],
    ['month', '2025-11-22', '2026-11-01'],
    ['days30', '2025-11-22', '2026-10-26'],
  ] as const)('%s, the first workout on %s: from %s until today', (period, first, from) => {
    const range = rangeFor(period, TODAY, first);

    expect(range).toEqual({ from, to: TODAY });
    expect(rangeProblem(range)).toBeNull();
  });
});

describe('firstDay', () => {
  it("is the first workout's own day", () => {
    const list = [workout('2026-10-31T23:30:00Z'), workout('2026-11-24T08:00:00Z')];

    expect(firstDay(list)).toBe('2026-11-01');
    expect(firstDay([])).toBeNull();
  });

  it('is the earliest day, also when a later one started first', () => {
    const tokyo = workout('2026-11-20T16:00:00Z', 3600, 100, 'Asia/Tokyo');
    const newYork = workout('2026-11-20T20:00:00Z', 3600, 100, 'America/New_York');

    expect(firstDay([tokyo, newYork])).toBe('2026-11-20');
  });
});

describe('period texts', () => {
  it.each([
    ['en', 'November 2026', '22 November 2025'],
    ['nl', 'november 2026', '22 november 2025'],
  ])('are in %s', (language, month, date) => {
    expect(monthText('2026-11-30', language)).toBe(month);
    expect(dateText('2025-11-22', language)).toBe(date);
  });

  // Runtimes differ in the spaces around the dash.
  const range = (from: string, to: string, language: string) =>
    rangeText({ from, to }, language).replace(/\s*–\s*/, '–');

  it('say a range as short as it goes', () => {
    expect(range('2026-11-01', '2026-11-24', 'en')).toBe('1–24 November 2026');
    expect(range('2026-10-26', '2026-11-24', 'nl')).toBe('26 oktober–24 november 2026');
    expect(range('2026-11-24', '2026-11-24', 'en')).toBe('24 November 2026');
  });
});
