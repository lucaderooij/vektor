import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

const healthSchema = z.object({ status: z.literal('ok') });

export const healthQuery = queryOptions({
  queryKey: ['health'],
  queryFn: async ({ signal }) => {
    const res = await fetch('/api/health', { signal });
    if (!res.ok) throw new Error(`Health check failed with ${res.status}`);
    return healthSchema.parse(await res.json());
  },
  retry: 1,
});
