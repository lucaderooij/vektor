import { describe, expect, it } from 'vitest';
import {
  applySettingsPatch,
  DEFAULT_SETTINGS,
  settingsPatchSchema,
  settingsSchema,
} from './settings.ts';

describe('the period of the totals', () => {
  it('is all time in settings from before it existed', () => {
    const old = { weightUnit: 'lb', effortUnit: 'rir', theme: 'dark', language: 'nl' };

    expect(settingsSchema.parse(old).totalsPeriod).toBe('all');
  });

  it('stays out of a change of something else', () => {
    expect(settingsPatchSchema.parse({ theme: 'light' })).toEqual({ theme: 'light' });

    const chosen = { ...DEFAULT_SETTINGS, totalsPeriod: 'month' } as const;
    expect(applySettingsPatch(chosen, { theme: 'light' }).totalsPeriod).toBe('month');
  });

  it.each(['all', 'year', 'month', 'days30'] as const)('can be changed to %s', (totalsPeriod) => {
    expect(settingsPatchSchema.parse({ totalsPeriod })).toEqual({ totalsPeriod });
    expect(applySettingsPatch(DEFAULT_SETTINGS, { totalsPeriod }).totalsPeriod).toBe(totalsPeriod);
  });

  it.each([null, '', 'range', 'week'])("can't be %j", (totalsPeriod) => {
    expect(settingsPatchSchema.safeParse({ totalsPeriod }).success).toBe(false);
  });
});

describe('the body profile', () => {
  const old = { weightUnit: 'kg', effortUnit: 'rir', theme: 'dark', language: 'en' };

  it('is empty in settings from before it existed', () => {
    const settings = settingsSchema.parse(old);
    expect(settings.sex).toBe('unstated');
    expect(settings.heightCm).toBeNull();
    expect(settings.birthDate).toBeNull();
    expect(settings.weightReminder).toEqual({ on: false, days: 7 });
    expect(settings.bodyFatReminder).toEqual({ on: false, days: 30 });
    expect(settings.weightReminderSkippedOn).toBeNull();
    expect(settings.bodyFatReminderSkippedOn).toBeNull();
  });

  it('is cleared by null and kept when left out', () => {
    const chosen = { ...DEFAULT_SETTINGS, heightCm: 182, birthDate: '1995-03-04' };
    expect(applySettingsPatch(chosen, { heightCm: null }).heightCm).toBeNull();
    expect(applySettingsPatch(chosen, { theme: 'light' }).heightCm).toBe(182);
    expect(applySettingsPatch(chosen, { birthDate: null }).birthDate).toBeNull();
    expect(settingsPatchSchema.parse({ theme: 'light' })).toEqual({ theme: 'light' });
  });

  it.each([
    { heightCm: 99.99 },
    { heightCm: 250.01 },
    { birthDate: '1899-12-31' },
    { birthDate: '2999-01-01' },
    { sex: 'other' },
    { weightReminder: { on: true, days: 0 } },
    { bodyFatReminder: { on: true, days: 91 } },
    { weightReminder: { on: true, days: 1.5 } },
  ])("can't be %j", (patch) => {
    expect(settingsPatchSchema.safeParse(patch).success).toBe(false);
  });

  it.each([
    { heightCm: 100 },
    { heightCm: 250 },
    { birthDate: '1900-01-01' },
    { sex: 'female' },
    { weightReminder: { on: true, days: 90 } },
    { weightReminderSkippedOn: '2026-11-26' },
    { bodyFatReminderSkippedOn: null },
  ])('can be %j', (patch) => {
    expect(settingsPatchSchema.parse(patch)).toEqual(patch);
  });
});
