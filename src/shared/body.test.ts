import { describe, expect, it } from 'vitest';
import {
  ageOn,
  createBodyEntrySchema,
  isReminderDue,
  latestEntry,
  type BodyEntry,
} from './body.ts';
import { DEFAULT_SETTINGS, type Settings } from './settings.ts';

const entry = (kind: BodyEntry['kind'], measuredOn: string, value = 80): BodyEntry => ({
  id: crypto.randomUUID(),
  kind,
  measuredOn,
  value,
  updatedAt: '2026-11-26T10:00:00.000Z',
});

const on = (extra: Partial<Settings> = {}): Settings => ({
  ...DEFAULT_SETTINGS,
  weightReminder: { on: true, days: 7 },
  ...extra,
});

describe('isReminderDue', () => {
  it('is due with no entry yet', () => {
    expect(isReminderDue('weight', on(), [], '2026-11-26')).toBe(true);
  });

  it('is due the interval after the newest entry, not a day before', () => {
    const entries = [entry('weight', '2026-11-12'), entry('weight', '2026-11-19')];
    expect(isReminderDue('weight', on(), entries, '2026-11-26')).toBe(true);
    expect(isReminderDue('weight', on(), entries, '2026-11-25')).toBe(false);
  });

  it('waits the interval after a skip', () => {
    const entries = [entry('weight', '2026-11-19')];
    const skipped = on({ weightReminderSkippedOn: '2026-11-24' });
    expect(isReminderDue('weight', skipped, entries, '2026-11-30')).toBe(false);
    expect(isReminderDue('weight', skipped, entries, '2026-12-01')).toBe(true);
  });

  it('waits after a skip with no entry yet', () => {
    const skipped = on({ weightReminderSkippedOn: '2026-11-26' });
    expect(isReminderDue('weight', skipped, [], '2026-12-02')).toBe(false);
    expect(isReminderDue('weight', skipped, [], '2026-12-03')).toBe(true);
  });

  it('is never due when off', () => {
    expect(isReminderDue('weight', DEFAULT_SETTINGS, [], '2026-11-26')).toBe(false);
  });

  it('counts only entries of its own kind', () => {
    const settings = on({ bodyFatReminder: { on: true, days: 30 } });
    const entries = [entry('weight', '2026-11-26')];
    expect(isReminderDue('bodyFat', settings, entries, '2026-11-26')).toBe(true);
    expect(isReminderDue('weight', settings, entries, '2026-11-26')).toBe(false);
  });
});

describe('isReminderDue, weekly', () => {
  // 2026-11-23 and 2026-11-30 are Mondays.
  const monday = (extra: Partial<Settings> = {}) => on({ weightReminderWeekday: 1, ...extra });

  it('is due with no entry yet, whatever the day', () => {
    expect(isReminderDue('weight', monday(), [], '2026-11-26')).toBe(true);
  });

  it('after an entry on the weekday, is due from the next one', () => {
    const entries = [entry('weight', '2026-11-23')];
    expect(isReminderDue('weight', monday(), entries, '2026-11-23')).toBe(false);
    expect(isReminderDue('weight', monday(), entries, '2026-11-29')).toBe(false);
    expect(isReminderDue('weight', monday(), entries, '2026-11-30')).toBe(true);
    expect(isReminderDue('weight', monday(), entries, '2026-12-02')).toBe(true);
  });

  it('after an entry the day before the weekday, is due on it', () => {
    const entries = [entry('weight', '2026-11-29')];
    expect(isReminderDue('weight', monday(), entries, '2026-11-30')).toBe(true);
  });

  it('skipped on the weekday, waits until the next one', () => {
    const skipped = monday({ weightReminderSkippedOn: '2026-11-30' });
    expect(isReminderDue('weight', skipped, [], '2026-12-01')).toBe(false);
    expect(isReminderDue('weight', skipped, [], '2026-12-06')).toBe(false);
    expect(isReminderDue('weight', skipped, [], '2026-12-07')).toBe(true);
  });

  it('ignores the interval', () => {
    const entries = [entry('weight', '2026-11-23')];
    const often = monday({ weightReminder: { on: true, days: 1 } });
    expect(isReminderDue('weight', often, entries, '2026-11-25')).toBe(false);
  });

  it('is never due while off', () => {
    expect(
      isReminderDue('weight', { ...DEFAULT_SETTINGS, weightReminderWeekday: 1 }, [], '2026-11-30'),
    ).toBe(false);
  });
});

describe('latestEntry', () => {
  it('is the newest of its kind, whatever the order', () => {
    const newest = entry('weight', '2026-11-20', 81);
    const entries = [newest, entry('weight', '2026-11-01'), entry('bodyFat', '2026-11-25')];
    expect(latestEntry(entries, 'weight')).toBe(newest);
    expect(latestEntry([], 'bodyFat')).toBeNull();
  });
});

describe('ageOn', () => {
  it('counts whole years, from the birthday on', () => {
    expect(ageOn('1995-03-04', '2026-03-03')).toBe(30);
    expect(ageOn('1995-03-04', '2026-03-04')).toBe(31);
  });

  it('has a 29 February birthday on 1 March in other years', () => {
    expect(ageOn('2000-02-29', '2026-02-28')).toBe(25);
    expect(ageOn('2000-02-29', '2026-03-01')).toBe(26);
  });
});

describe('createBodyEntrySchema', () => {
  const create = (kind: BodyEntry['kind'], value: number) =>
    createBodyEntrySchema.safeParse({
      id: crypto.randomUUID(),
      kind,
      measuredOn: '2026-11-26',
      value,
    }).success;

  it('takes weights of 20 to 400 kg', () => {
    expect([create('weight', 19.9), create('weight', 20), create('weight', 400)]).toEqual([
      false,
      true,
      true,
    ]);
    expect(create('weight', 400.1)).toBe(false);
  });

  it('takes body fat of 2 to 70 %', () => {
    expect([create('bodyFat', 1.9), create('bodyFat', 2), create('bodyFat', 70)]).toEqual([
      false,
      true,
      true,
    ]);
    expect(create('bodyFat', 70.1)).toBe(false);
  });
});
