import { settingsSchema, type Settings } from '../../../shared/settings.ts';

/**
 * The effective settings, copied to localStorage so the next app load can show the right theme
 * and language from the first frame, before IndexedDB or the server answer. The inline script
 * in index.html reads the same key; keep the two in step.
 */
export const MIRROR_KEY = 'vektor-settings';

const browserStorage = (): Storage | undefined =>
  typeof localStorage === 'undefined' ? undefined : localStorage;

export function readMirror(storage: Storage | undefined = browserStorage()): Settings | null {
  try {
    const raw = storage?.getItem(MIRROR_KEY);
    if (raw === null || raw === undefined) return null;
    const parsed = settingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    // Unreadable, blocked (private mode) or not JSON: start from the defaults.
    return null;
  }
}

export function writeMirror(settings: Settings, storage: Storage | undefined = browserStorage()) {
  try {
    storage?.setItem(MIRROR_KEY, JSON.stringify(settings));
  } catch {
    // Full or blocked: only the next first frame may show the defaults.
  }
}
