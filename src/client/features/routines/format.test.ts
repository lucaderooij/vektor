import { createInstance, type Resource } from 'i18next';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dayText, scheduleText } from './format.ts';

const strings = (language: string) =>
  JSON.parse(
    readFileSync(new URL(`../../i18n/${language}.json`, import.meta.url), 'utf8'),
  ) as Resource[string][string];
const i18n = createInstance();
await i18n.init({
  resources: { en: { translation: strings('en') }, nl: { translation: strings('nl') } },
});
const en = i18n.getFixedT('en');
const nl = i18n.getFixedT('nl');
const interval = (everyDays: number) =>
  ({ kind: 'interval', everyDays, startDate: '2026-11-24' }) as const;

describe('scheduleText', () => {
  it('names the days of the week', () => {
    expect(scheduleText({ kind: 'weekdays', days: [1, 4] }, en, 'en')).toBe('Mon, Thu');
    expect(scheduleText({ kind: 'weekdays', days: [1, 4] }, nl, 'nl')).toBe('ma, do');
    expect(scheduleText({ kind: 'weekdays', days: [7] }, en, 'en')).toBe('Sun');
  });

  it('says every day for all seven and for every 1 day', () => {
    const all = { kind: 'weekdays', days: [1, 2, 3, 4, 5, 6, 7] } as const;
    expect(scheduleText({ ...all, days: [...all.days] }, en, 'en')).toBe('Every day');
    expect(scheduleText(interval(1), en, 'en')).toBe('Every day');
    expect(scheduleText(interval(1), nl, 'nl')).toBe('Elke dag');
  });

  it('counts the days of an interval', () => {
    expect(scheduleText(interval(3), en, 'en')).toBe('Every 3 days');
    expect(scheduleText(interval(3), nl, 'nl')).toBe('Elke 3 dagen');
  });

  it("says when it doesn't repeat", () => {
    expect(scheduleText({ kind: 'none' }, en, 'en')).toBe("Doesn't repeat");
    expect(scheduleText({ kind: 'none' }, nl, 'nl')).toBe('Herhaalt niet');
  });
});

describe('dayText', () => {
  it('says today and tomorrow, else the date', () => {
    expect(dayText('2026-11-24', '2026-11-24', en, 'en')).toBe('today');
    expect(dayText('2026-11-25', '2026-11-24', nl, 'nl')).toBe('morgen');
    expect(dayText('2026-12-01', '2026-11-30', en, 'en')).toBe('tomorrow');
    expect(dayText('2026-11-26', '2026-11-24', en, 'en')).toBe('Thu 26 Nov');
    expect(dayText('2026-11-26', '2026-11-24', nl, 'nl')).toBe('do 26 nov');
  });

  it('adds the year when it is another one', () => {
    expect(dayText('2027-01-04', '2026-11-24', en, 'en')).toMatch(/Mon,? 4 Jan 2027/);
  });
});
