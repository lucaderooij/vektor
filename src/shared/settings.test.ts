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
