import { describe, expect, it } from 'vitest';
import {
  applySettingsPatch,
  DEFAULT_SETTINGS,
  settingsPatchSchema,
  settingsSchema,
} from './settings.ts';
import { isTimeZone, timezoneSchema } from './timezone.ts';

describe('isTimeZone', () => {
  it.each(['Europe/Amsterdam', 'America/Argentina/Buenos_Aires', 'Asia/Tokyo', 'UTC', 'Etc/GMT+1'])(
    'accepts %s',
    (name) => {
      expect(isTimeZone(name)).toBe(true);
    },
  );

  it.each(['+01:00', '-05:00', 'Mars/Olympus', 'Etc/Unknown', '', '../x', 'Europe//Amsterdam'])(
    'refuses %j',
    (name) => {
      expect(isTimeZone(name)).toBe(false);
    },
  );

  it('refuses names over 64 characters', () => {
    expect(timezoneSchema.safeParse(`Europe/${'A'.repeat(58)}`).success).toBe(false);
  });
});

describe('the timezone setting', () => {
  it('is null by default, also in saved settings from before it existed', () => {
    expect(DEFAULT_SETTINGS.timezone).toBeNull();
    const old = { weightUnit: 'lb', effortUnit: 'rpe', theme: 'light', language: 'nl' };
    expect(settingsSchema.parse(old)).toMatchObject({ ...old, timezone: null });
  });

  it('can be changed to a valid name, but not cleared or set to junk', () => {
    expect(settingsPatchSchema.safeParse({ timezone: 'Asia/Tokyo' }).success).toBe(true);
    expect(settingsPatchSchema.safeParse({ timezone: null }).success).toBe(false);
    expect(settingsPatchSchema.safeParse({ timezone: 'Mars/Olympus' }).success).toBe(false);
  });

  it('is kept by other changes and set by its own', () => {
    const tokyo = applySettingsPatch(DEFAULT_SETTINGS, { timezone: 'Asia/Tokyo' });
    expect(tokyo.timezone).toBe('Asia/Tokyo');
    expect(applySettingsPatch(tokyo, { theme: 'light' }).timezone).toBe('Asia/Tokyo');
  });
});
