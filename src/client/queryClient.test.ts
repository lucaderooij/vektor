import { describe, expect, it } from 'vitest';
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
});
