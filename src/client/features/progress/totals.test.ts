import { describe, expect, it } from 'vitest';
import type { WorkoutTotals } from '../../../shared/workouts.ts';
import { dateText, firstDay, monthText, totalsIn } from './totals.ts';

const TODAY = '2026-11-24';

function workout(
  startedAt: string,
  seconds = 3600,
  volumeKg = 100,
  timezone = 'Europe/Amsterdam',
): WorkoutTotals {
  return {
    id: startedAt,
    startedAt,
    endedAt: new Date(Date.parse(startedAt) + seconds * 1000).toISOString(),
    timezone,
    volumeKg,
  };
}

const count = (period: 'all' | 'year' | 'month', workouts: WorkoutTotals[], today = TODAY) =>
  totalsIn(period, today, workouts).workouts;

describe('totalsIn', () => {
  it('is nothing without workouts', () => {
    expect(totalsIn('all', TODAY, [])).toEqual({ minutes: 0, workouts: 0, volumeKg: 0 });
  });

  it('adds up time, workouts and volume', () => {
    const list = [
      workout('2026-11-20T08:00:00Z', 3600, 1140),
      workout('2026-11-23T08:00:00Z', 2700, 0),
      workout('2026-11-24T08:00:00Z', 600, 412.5),
    ];

    expect(totalsIn('all', TODAY, list)).toEqual({ minutes: 115, workouts: 3, volumeKg: 1552.5 });
  });

  it("rounds each workout's time, so it is what History adds up to", () => {
    const list = [workout('2026-11-20T08:00:00Z', 1770), workout('2026-11-21T08:00:00Z', 1770)];

    expect(totalsIn('all', TODAY, list).minutes).toBe(60);
  });

  it('takes no time off for an end before the start', () => {
    const list = [workout('2026-11-20T08:00:00Z', -3600), workout('2026-11-21T08:00:00Z', 600)];

    expect(totalsIn('all', TODAY, list).minutes).toBe(10);
  });

  it('keeps the year and the month of today', () => {
    const list = [
      workout('2025-11-24T08:00:00Z'),
      workout('2026-10-24T08:00:00Z'),
      workout('2026-11-01T08:00:00Z'),
      workout('2026-11-24T08:00:00Z'),
    ];

    expect([count('all', list), count('year', list), count('month', list)]).toEqual([4, 3, 2]);
  });

  it("puts a workout on its own timezone's day", () => {
    // 1 November, 00:30 in Amsterdam; 1 January 2027, 08:30 in Tokyo.
    const november = workout('2026-10-31T23:30:00Z');
    const newYear = workout('2026-12-31T23:30:00Z', 3600, 100, 'Asia/Tokyo');

    expect(count('month', [november])).toBe(1);
    expect(count('month', [november], '2026-10-31')).toBe(0);
    expect(count('year', [newYear], '2027-01-01')).toBe(1);
    expect(count('year', [newYear], '2026-12-31')).toBe(0);
  });

  it('counts an unknown timezone as UTC', () => {
    const list = [workout('2026-10-31T23:30:00Z', 3600, 100, 'Mars/Olympus')];

    expect([count('month', list), count('month', list, '2026-10-31')]).toEqual([0, 1]);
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
});
