import { z } from 'zod';

// IANA names: segments of letters, digits, "_", "+" and "-", separated by single slashes, the
// first starting with a letter (Europe/Amsterdam, America/Argentina/Buenos_Aires, Etc/GMT+1).
// Offsets such as "+01:00", which newer Intl versions also take, are not names.
const IANA_NAME = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/;

// The names found known: checking one is slow, and the totals check every workout's.
const known = new Set<string>();

/** True for an IANA timezone name this runtime knows. */
export function isTimeZone(name: string): boolean {
  if (known.has(name)) return true;
  if (!IANA_NAME.test(name)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: name });
    known.add(name);
    return true;
  } catch {
    return false;
  }
}

export const timezoneSchema = z
  .string()
  .min(1)
  .max(64)
  .refine(isTimeZone, 'Not a known IANA timezone.');
