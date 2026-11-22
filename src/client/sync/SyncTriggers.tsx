import { useEffect } from 'react';
import { useConnection } from '../pwa/useConnection.ts';
import { kickSync } from './index.ts';
import { useOutbox } from './useOutbox.ts';

const RETRY_MS = 15_000;

/** Starts a sync whenever it could get through. Renders nothing. */
export function SyncTriggers() {
  const connection = useConnection();
  const { pending } = useOutbox();

  // Back online, or the PC answers again.
  useEffect(() => {
    if (connection === 'ok') kickSync();
  }, [connection]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') kickSync();
    };
    window.addEventListener('online', kickSync);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', kickSync);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // While changes wait, keep trying: the health check may not notice the PC coming back.
  useEffect(() => {
    if (pending === 0) return;
    const timer = setInterval(() => {
      if (navigator.onLine) kickSync();
    }, RETRY_MS);
    return () => {
      clearInterval(timer);
    };
  }, [pending]);

  return null;
}
