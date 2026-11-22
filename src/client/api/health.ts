import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

const healthSchema = z.object({ status: z.literal('ok'), database: z.literal('ok') });

/** Whether the Vektor server (and its database) can be reached. Never cached by the SW. */
export const healthQuery = queryOptions({
  queryKey: ['health'],
  queryFn: async ({ signal }) => {
    const res = await fetch('/api/health', { signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`Health check failed with ${res.status}`);
    return healthSchema.parse(await res.json());
  },
  retry: 1,
  refetchInterval: 30_000,
  refetchOnWindowFocus: true,
});
