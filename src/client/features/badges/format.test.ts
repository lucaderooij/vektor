import { readFileSync } from 'node:fs';
import { createInstance, type Resource } from 'i18next';
import { describe, expect, it } from 'vitest';
import type { Badge } from './badges.ts';
import { badgeName, progressFraction, progressText, reachedText, tierLabel } from './format.ts';

const i18n = createInstance();
const translation = (language: string) =>
  JSON.parse(
    readFileSync(new URL(`../../i18n/${language}.json`, import.meta.url), 'utf8'),
  ) as Resource;
await i18n.init({
  lng: 'en',
  resources: { en: { translation: translation('en') }, nl: { translation: translation('nl') } },
});
const t = i18n.getFixedT('en');
const nl = i18n.getFixedT('nl');

// 23 Nov in Tokyo.
const AT = { startedAt: '2026-11-22T20:00:00.000Z', timezone: 'Asia/Tokyo' };
const NOW = new Date('2026-11-26T12:00:00Z');

function badge(kind: Badge['kind'], tiers: number[], reachedCount: number, amount: number): Badge {
  return {
    key: kind,
    kind,
    tiers,
    reached: tiers.map((_, i) => (i < reachedCount ? AT : null)),
    amount,
  };
}

const workouts = badge('workouts', [1, 10, 25, 50], 3, 37);
const volume = badge('volume', [10_000, 50_000, 100_000, 250_000], 0, 8412);
const time = badge('time', [600, 1500], 0, 389);
const beaten = badge('beaten', [1, 5], 1, 3);
const stronger: Badge = {
  ...badge('stronger', [90.75, 103.125, 123.75, 165], 1, 97.5),
  key: 'stronger:e1',
  exerciseId: 'e1',
  base: { value: 82.5, unit: 'kg' },
};
const reps: Badge = {
  ...badge('stronger', [9, 10, 12, 16], 0, 8),
  base: { value: 8, unit: 'reps' },
  exerciseId: 'e2',
};
const names = new Map([['e1', 'Bench press']]);

describe('badgeName', () => {
  it('names the totals badges, and the Stronger one after its exercise', () => {
    expect(badgeName(beaten, t, names)).toBe('Records beaten');
    expect(badgeName(stronger, t, names)).toBe('Stronger: Bench press');
    expect(badgeName(stronger, nl, names)).toBe('Sterker: Bench press');
  });
});

describe('tierLabel', () => {
  it.each([
    [workouts, 0, 'kg', '1 workout'],
    [workouts, 2, 'kg', '25 workouts'],
    [volume, 0, 'kg', '10 000 kg'],
    // 22 046 lb, and in thousands from 100 000.
    [volume, 0, 'lb', '22 046 lb'],
    [volume, 3, 'lb', '551k lb'],
    [time, 1, 'kg', '25 h'],
    [beaten, 1, 'kg', '5 records'],
    [stronger, 1, 'kg', '+25%'],
    [stronger, 3, 'kg', '+100%'],
  ] as const)('%#: %s', (b, index, unit, text) => {
    expect(tierLabel(b, index, unit, t)).toBe(text);
  });

  it('is Dutch', () => {
    expect(tierLabel(workouts, 2, 'kg', nl)).toBe('25 trainingen');
    expect(tierLabel(time, 0, 'kg', nl)).toBe('10 u');
  });
});

describe('reachedText', () => {
  it('has the highest tier reached and its date, or nothing', () => {
    expect(reachedText(workouts, 'kg', t, 'en', NOW)).toBe('25 workouts · 23 Nov');
    expect(reachedText(volume, 'kg', t, 'en', NOW)).toBeNull();
  });
});

describe('progressText', () => {
  it.each([
    [workouts, 'kg', '37 of 50 workouts'],
    [volume, 'kg', '8 412 of 10 000 kg'],
    [time, 'kg', '6 of 10 h'],
    [beaten, 'kg', '3 of 5 records'],
    // 103.125 kg, rounded up: what is shown is enough.
    [stronger, 'kg', '97.5 of 103.13 kg · from 82.5 kg'],
    [stronger, 'lb', '214.95 of 227.36 lb · from 181.88 lb'],
    [reps, 'kg', '8 of 9 reps · from 8 reps'],
  ] as const)('%#: %s', (b, unit, text) => {
    expect(progressText(b, unit, t)).toBe(text);
  });

  it('is Dutch, and has nothing when every tier is reached', () => {
    expect(progressText(workouts, 'kg', nl)).toBe('37 van 50 trainingen');
    expect(progressText({ ...beaten, reached: [AT, AT] }, 'kg', t)).toBeNull();
  });
});

describe('progressFraction', () => {
  it('goes from 0, or the start of a Stronger badge, to the next tier', () => {
    expect(progressFraction(workouts)).toBeCloseTo(37 / 50);
    expect(progressFraction(stronger)).toBeCloseTo(15 / 20.625);
    expect(progressFraction(reps)).toBe(0);
    expect(progressFraction({ ...beaten, reached: [AT, AT] })).toBe(1);
  });
});
