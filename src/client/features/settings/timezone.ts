import { isTimeZone } from '../../../shared/timezone.ts';

const readIntl = (): string | undefined => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The device's IANA timezone, or null when it reports none the server would take. */
export function deviceTimezone(read: () => string | undefined = readIntl): string | null {
  try {
    const tz = read();
    return tz !== undefined && isTimeZone(tz) ? tz : null;
  } catch {
    return null;
  }
}

/**
 * The timezone to save now: the device's, when it differs from the saved one and hasn't been
 * saved since the app opened (`saved` this load). A refused save is dropped by the sync engine,
 * so the saved timezone stays different; without the second check that would loop.
 */
export function timezoneToSave(
  device: string | null,
  current: string | null,
  savedThisLoad: ReadonlySet<string>,
): string | null {
  if (device === null || device === current || savedThisLoad.has(device)) return null;
  return device;
}

/** The offset from UTC at `at`, e.g. "UTC+09:00", "UTC−05:00", or "UTC" itself. */
export function offsetLabel(timezone: string, at: Date = new Date()): string {
  const part = new Intl.DateTimeFormat('en', { timeZone: timezone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value;
  // "GMT+09:00", and "GMT" (or "GMT+00:00" in some engines) for zero. A true minus sign reads
  // better than a hyphen.
  const offset = (part ?? 'GMT')
    .replace(/^GMT/, '')
    .replace(/^[+-]00:00$/, '')
    .replace('-', '−');
  return `UTC${offset}`;
}

/** The name as shown: "America/New_York" reads "America/New York". */
export function timezoneName(timezone: string): string {
  return timezone.replaceAll('_', ' ');
}
