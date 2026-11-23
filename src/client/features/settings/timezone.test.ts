import { describe, expect, it } from 'vitest';
import { deviceTimezone, offsetLabel, timezoneName, timezoneToSave } from './timezone.ts';

describe('deviceTimezone', () => {
  it("is the device's IANA timezone", () => {
    expect(deviceTimezone(() => 'Asia/Tokyo')).toBe('Asia/Tokyo');
  });

  it.each([undefined, '', 'Etc/Unknown', '+01:00'])('is null when the device reports %j', (tz) => {
    expect(deviceTimezone(() => tz)).toBeNull();
  });

  it('is null when reading it throws', () => {
    expect(
      deviceTimezone(() => {
        throw new Error('no Intl');
      }),
    ).toBeNull();
  });
});

describe('timezoneToSave', () => {
  it('is the device timezone when the saved one differs or is unknown', () => {
    expect(timezoneToSave('Asia/Tokyo', 'Europe/Amsterdam', new Set())).toBe('Asia/Tokyo');
    expect(timezoneToSave('Asia/Tokyo', null, new Set())).toBe('Asia/Tokyo');
  });

  it('is null when nothing changed or the device reports none', () => {
    expect(timezoneToSave('Asia/Tokyo', 'Asia/Tokyo', new Set())).toBeNull();
    expect(timezoneToSave(null, 'Asia/Tokyo', new Set())).toBeNull();
  });

  it('is null when that timezone was already saved once since the app opened', () => {
    // A refused save is dropped, so the saved one stays different: never loop.
    expect(timezoneToSave('Asia/Tokyo', 'Europe/Amsterdam', new Set(['Asia/Tokyo']))).toBeNull();
  });
});

describe('offsetLabel', () => {
  const winter = new Date('2026-01-15T12:00:00Z');
  const summer = new Date('2026-07-15T12:00:00Z');

  it('shows the offset from UTC at that moment', () => {
    expect(offsetLabel('Asia/Tokyo', winter)).toBe('UTC+09:00');
    expect(offsetLabel('Europe/Amsterdam', winter)).toBe('UTC+01:00');
    expect(offsetLabel('Europe/Amsterdam', summer)).toBe('UTC+02:00');
    expect(offsetLabel('America/New_York', winter)).toBe('UTC−05:00');
    expect(offsetLabel('Asia/Kolkata', winter)).toBe('UTC+05:30');
  });

  it('shows UTC itself without an offset', () => {
    expect(offsetLabel('UTC', winter)).toBe('UTC');
    expect(offsetLabel('Europe/London', winter)).toBe('UTC');
  });
});

describe('timezoneName', () => {
  it('shows underscores as spaces', () => {
    expect(timezoneName('America/New_York')).toBe('America/New York');
    expect(timezoneName('America/Argentina/Buenos_Aires')).toBe('America/Argentina/Buenos Aires');
  });
});
