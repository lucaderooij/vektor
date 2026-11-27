import { readFileSync } from 'node:fs';
import { createInstance, type Resource } from 'i18next';
import { describe, expect, it } from 'vitest';
import { WEIGHTS, type BodyweightLoad } from '../../../shared/load.ts';
import { loadSummary, studyRowLabel } from './format.ts';

const i18n = createInstance();
const read = (lang: string) =>
  JSON.parse(readFileSync(new URL(`../../i18n/${lang}.json`, import.meta.url), 'utf8')) as Resource;
await i18n.init({
  lng: 'en',
  resources: { en: { translation: read('en') }, nl: { translation: read('nl') } },
});
const en = i18n.getFixedT('en');
const nl = i18n.getFixedT('nl');

const bodyweight = (sharePct: number, origin: BodyweightLoad['origin']): BodyweightLoad => ({
  kind: 'bodyweight',
  sharePct,
  origin,
  studyRow: null,
});

describe('loadSummary', () => {
  it('says Weights', () => {
    expect(loadSummary(WEIGHTS, en)).toBe('Weights');
    expect(loadSummary(WEIGHTS, nl)).toBe('Gewichten');
  });

  it('says the share and where it came from', () => {
    expect(loadSummary(bodyweight(64, 'study'), en)).toBe('Bodyweight · 64 % · study');
    expect(loadSummary(bodyweight(66, 'calculated'), en)).toBe('Bodyweight · 66 % · calculated');
    expect(loadSummary(bodyweight(61, 'measured'), en)).toBe('Bodyweight · 61 % · measured');
    expect(loadSummary(bodyweight(100, 'typed'), en)).toBe('Bodyweight · 100 % · typed');
    expect(loadSummary(bodyweight(61, 'measured'), nl)).toBe('Lichaamsgewicht · 61 % · gemeten');
  });
});

describe('studyRowLabel', () => {
  it("names the row with the study's share", () => {
    expect(studyRowLabel('pushUpFeet30', en)).toBe('Push-up, feet raised 30 cm · 70 %');
    expect(studyRowLabel('pullUp', nl)).toBe('Optrekken · 100 %');
  });
});
