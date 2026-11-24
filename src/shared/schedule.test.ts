import { describe, expect, it } from 'vitest';
import {
  addDays,
  isoWeekday,
  localDateIn,
  nextOccurrence,
  NO_SCHEDULE,
  occursOn,
  scheduleSchema,
  type Schedule,
} from './schedule.ts';

const weekdays = (...days: number[]): Schedule => ({ kind: 'weekdays', days });
const every = (everyDays: number, startDate: string): Schedule => ({
  kind: 'interval',
  everyDays,
  startDate,
});

describe('calendar days', () => {
  it('localDateIn is the date on the clock there', () => {
    const at = new Date('2026-11-24T23:30:00Z');
    expect(localDateIn(at, 'Europe/Amsterdam')).toBe('2026-11-25');
    expect(localDateIn(at, 'America/New_York')).toBe('2026-11-24');
    expect(localDateIn(new Date('2026-01-01T03:00:00Z'), 'America/New_York')).toBe('2025-12-31');
  });

  it('isoWeekday runs from Monday 1 to Sunday 7', () => {
    expect(isoWeekday('2026-11-23')).toBe(1);
    expect(isoWeekday('2026-11-24')).toBe(2);
    expect(isoWeekday('2026-11-29')).toBe(7);
  });

  it('addDays crosses years, leap days and daylight saving', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('no schedule', () => {
  it('never occurs', () => {
    expect(occursOn(NO_SCHEDULE, '2026-11-24')).toBe(false);
    expect(nextOccurrence(NO_SCHEDULE, '2026-11-24')).toBeNull();
  });
});

describe('days of the week', () => {
  const mondayThursday = weekdays(1, 4);

  it('occurs on those days', () => {
    expect(occursOn(mondayThursday, '2026-11-23')).toBe(true);
    expect(occursOn(mondayThursday, '2026-11-24')).toBe(false);
    expect(occursOn(mondayThursday, '2026-11-26')).toBe(true);
  });

  it('next is the nearest of them, today included', () => {
    expect(nextOccurrence(mondayThursday, '2026-11-24')).toBe('2026-11-26');
    expect(nextOccurrence(mondayThursday, '2026-11-26')).toBe('2026-11-26');
    expect(nextOccurrence(mondayThursday, '2026-11-27')).toBe('2026-11-30');
    expect(nextOccurrence(weekdays(1), '2026-11-24')).toBe('2026-11-30');
  });
});

describe('every n days', () => {
  it('counts from the start date and never before it', () => {
    const schedule = every(3, '2026-11-24');
    expect(occursOn(schedule, '2026-11-24')).toBe(true);
    expect(occursOn(schedule, '2026-11-25')).toBe(false);
    expect(occursOn(schedule, '2026-11-27')).toBe(true);
    expect(occursOn(schedule, '2026-11-21')).toBe(false);
  });

  it('next is the next multiple, today included', () => {
    const schedule = every(3, '2026-11-24');
    expect(nextOccurrence(schedule, '2026-11-24')).toBe('2026-11-24');
    expect(nextOccurrence(schedule, '2026-11-25')).toBe('2026-11-27');
    expect(nextOccurrence(schedule, '2026-11-01')).toBe('2026-11-24');
    expect(nextOccurrence(every(1, '2026-11-24'), '2027-02-03')).toBe('2027-02-03');
  });

  it('is not shifted by daylight saving', () => {
    // The Netherlands move the clock on 29 March 2026.
    expect(nextOccurrence(every(2, '2026-03-27'), '2026-03-30')).toBe('2026-03-31');
    expect(nextOccurrence(every(2, '2026-03-27'), '2026-03-28')).toBe('2026-03-29');
  });
});

describe('scheduleSchema', () => {
  const ok = (value: unknown) => scheduleSchema.safeParse(value).success;

  it('takes the three kinds', () => {
    expect(ok({ kind: 'none' })).toBe(true);
    expect(ok({ kind: 'weekdays', days: [7] })).toBe(true);
    expect(ok({ kind: 'interval', everyDays: 365, startDate: '2026-11-24' })).toBe(true);
  });

  it('sorts the days', () => {
    expect(scheduleSchema.parse({ kind: 'weekdays', days: [4, 1] })).toEqual(weekdays(1, 4));
  });

  it.each([
    { kind: 'weekdays', days: [] },
    { kind: 'weekdays', days: [0] },
    { kind: 'weekdays', days: [8] },
    { kind: 'weekdays', days: [1, 1] },
    { kind: 'weekdays', days: [1.5] },
    { kind: 'weekdays' },
    { kind: 'interval', everyDays: 0, startDate: '2026-11-24' },
    { kind: 'interval', everyDays: 366, startDate: '2026-11-24' },
    { kind: 'interval', everyDays: 1.5, startDate: '2026-11-24' },
    { kind: 'interval', everyDays: 3, startDate: '2026-02-30' },
    { kind: 'interval', everyDays: 3, startDate: '1999-12-31' },
    { kind: 'interval', everyDays: 3, startDate: '2101-01-01' },
    { kind: 'interval', everyDays: 3 },
    { kind: 'none', days: [1] },
    { kind: 'monthly' },
  ])('refuses %j', (value) => {
    expect(ok(value)).toBe(false);
  });
});
