import { describe, expect, it } from 'vitest';
import { ApiRequestError } from './api/request.ts';
import { CACHE_MAX_AGE_MS } from './sync/persist.ts';
import { queryClient } from './queryClient.ts';

// Browsers run a setTimeout longer than this at once, which would drop inactive queries
// immediately instead of keeping them for offline use.
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

describe('queryClient', () => {
  it('keeps inactive queries at least as long as the saved cache, with a timer browsers honour', () => {
    const gcTime = queryClient.getDefaultOptions().queries?.gcTime;
    expect(gcTime === Infinity || (gcTime !== undefined && gcTime <= MAX_TIMEOUT_MS)).toBe(true);
    expect(gcTime === undefined ? 0 : gcTime).toBeGreaterThanOrEqual(CACHE_MAX_AGE_MS);
  });

  it('rechecks the server at once when a request could not reach it', async () => {
    queryClient.setQueryData(['health'], { status: 'ok', database: 'ok' });
    const health = () => queryClient.getQueryCache().find({ queryKey: ['health'] })?.state;

    await queryClient
      .query({
        queryKey: ['workouts', 'probe-refused'],
        queryFn: () => Promise.reject(new ApiRequestError('not_found', 404, 'Gone.')),
        retry: false,
      })
      .catch(() => undefined);
    expect(health()?.isInvalidated).toBe(false);

    await queryClient
      .query({
        queryKey: ['workouts', 'probe-unreachable'],
        queryFn: () => Promise.reject(new ApiRequestError('network', 0, 'Unreachable.')),
        retry: false,
      })
      .catch(() => undefined);
    expect(health()?.isInvalidated).toBe(true);
  });
});
