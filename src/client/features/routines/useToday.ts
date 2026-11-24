import { useCallback, useSyncExternalStore } from 'react';
import { localDateIn } from '../../../shared/schedule.ts';
import { useSettings } from '../settings/api.ts';
import { deviceTimezone } from '../settings/timezone.ts';

const CHECK_MS = 60_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, CHECK_MS);
  // An installed app often resumes days later without reloading.
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/** Today's date in the user's timezone (Future 3); the screen follows when it changes. */
export function useToday(): string {
  const { timezone } = useSettings();
  return useSyncExternalStore(
    subscribe,
    useCallback(() => localDateIn(new Date(), timezone ?? deviceTimezone() ?? 'UTC'), [timezone]),
  );
}
