import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { healthQuery } from '../api/health.ts';

export type Connection = 'ok' | 'offline' | 'unreachable';

/**
 * 'offline': the device has no network. 'unreachable': online, but the Vektor server can't be
 * reached (the PC may be off). Recovers by itself on the online event and the periodic check.
 */
export function useConnection(): Connection {
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const health = useQuery({ ...healthQuery, enabled: online });

  if (!online) return 'offline';
  if (health.isError && !health.isFetching) return 'unreachable';
  return 'ok';
}
