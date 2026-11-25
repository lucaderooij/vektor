import { readFileSync } from 'node:fs';
import { createInstance, type Resource } from 'i18next';
import { describe, expect, it } from 'vitest';
import { estimateFigure, recordDate, setFigure, spoken } from './format.ts';

const i18n = createInstance();
await i18n.init({
  lng: 'en',
  resources: {
    en: {
      translation: JSON.parse(
        readFileSync(new URL('../../i18n/en.json', import.meta.url), 'utf8'),
      ) as Resource,
    },
  },
});
const t = i18n.getFixedT('en');

const set = (weightKg: number, reps: number) => ({
  weightKg,
  reps,
  startedAt: '2026-11-22T20:00:00.000Z',
  timezone: 'Asia/Tokyo',
});

describe('setFigure', () => {
  it.each([
    [100, 5, 'kg', { value: '100', after: 'kg × 5' }],
    [82.5, 12, 'kg', { value: '82.5', after: 'kg × 12' }],
    // 225 lb, as it is stored.
    [102.0583, 3, 'lb', { value: '225', after: 'lb × 3' }],
    [0, 15, 'kg', { value: '15', after: 'reps' }],
    [0, 1, 'lb', { value: '1', after: 'rep' }],
  ] as const)('shows %d kg × %d in %s', (weightKg, reps, unit, figure) => {
    expect(setFigure(set(weightKg, reps), unit, t)).toEqual(figure);
  });
});

describe('estimateFigure', () => {
  const estimate = (estimateKg: number, reps: number) => ({ ...set(100, reps), estimateKg });

  it('is to one decimal, in the unit', () => {
    expect(estimateFigure(estimate(112.511, 5), 'kg', t)).toEqual({ value: '112.5', after: 'kg' });
    expect(estimateFigure(estimate(105.96, 3), 'kg', t)).toEqual({ value: '106', after: 'kg' });
    expect(estimateFigure(estimate(112.511, 5), 'lb', t)).toEqual({ value: '248', after: 'lb' });
  });

  it('is exactly what was lifted after one rep', () => {
    expect(estimateFigure(estimate(101.25, 1), 'kg', t)).toEqual({ value: '101.25', after: 'kg' });
  });
});

describe('spoken', () => {
  it('is the figure in words', () => {
    expect(spoken({ value: '100', after: 'kg × 5' })).toBe('100 kg × 5');
    expect(spoken(null)).toBe('–');
  });
});

describe('recordDate', () => {
  const on = (now: string, language = 'en') => recordDate(set(100, 5), language, new Date(now));

  it("is the workout's date in its own timezone, with the year when it isn't this one", () => {
    // 23 November, 05:00 in Tokyo.
    expect(on('2026-12-01T12:00:00Z')).toBe('23 Nov');
    expect(on('2027-01-02T12:00:00Z')).toBe('23 Nov 2026');
    expect(on('2026-12-01T12:00:00Z', 'nl')).toBe('23 nov');
  });

  it('judges the year where the workout was', () => {
    const newYear = { ...set(100, 5), startedAt: '2026-12-31T16:00:00.000Z' };

    // 1 January 2027, 01:00 in Tokyo, and a minute later.
    expect(recordDate(newYear, 'en', new Date('2026-12-31T16:01:00Z'))).toBe('1 Jan');
  });
});
