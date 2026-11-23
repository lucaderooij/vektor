import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

const healthSchema = z.object({ status: z.literal('ok'), database: z.literal('ok') });

/** A PC that sleeps may not answer at all; the browser itself waits a minute or longer. */
const ANSWER_WITHIN_MS = 8000;

/** Whether the Vektor server (and its database) can be reached. Never cached by the SW. */
export const healthQuery = queryOptions({
  queryKey: ['health'],
  queryFn: async ({ signal }) => {
    // A timer rather than AbortSignal.any with a timeout, which WebKit let go of (no abort).
    const controller = new AbortController();
    const abort = () => {
      controller.abort();
    };
    signal.addEventListener('abort', abort);
    const timer = setTimeout(abort, ANSWER_WITHIN_MS);
    try {
      const res = await fetch('/api/health', { signal: controller.signal, cache: 'no-store' });
      if (!res.ok) throw new Error(`Health check failed with ${res.status}`);
      return healthSchema.parse(await res.json());
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    }
  },
  retry: 1,
  refetchInterval: 30_000,
  refetchOnWindowFocus: true,
});
