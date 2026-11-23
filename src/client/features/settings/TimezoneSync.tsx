import { useEffect, useRef, useState } from 'react';
import { kickSync, outbox } from '../../sync/index.ts';
import { useSettings } from './api.ts';
import { deviceTimezone, timezoneToSave } from './timezone.ts';

/**
 * Saves the device's timezone to the user's settings when it differs, quietly (decided
 * 2026-11-22): on every app load, when the saved settings arrive, and when the app comes back
 * to the foreground (an installed iPhone app often resumes without reloading, e.g. after a
 * flight). The `setTimezone` op is quiet: no notice counts it.
 */
export function TimezoneSync() {
  const { timezone } = useSettings();
  const [device, setDevice] = useState(deviceTimezone);
  const savedThisLoad = useRef(new Set<string>());

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') setDevice(deviceTimezone());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    const next = timezoneToSave(device, timezone, savedThisLoad.current);
    if (next === null) return;
    savedThisLoad.current.add(next);
    outbox
      .enqueue({ type: 'setTimezone', timezone: next })
      .then(kickSync)
      .catch(() => {
        // Not stored (storage failing): the next app load tries again.
      });
  }, [device, timezone]);

  return null;
}
