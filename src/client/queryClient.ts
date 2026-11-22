import { QueryClient } from '@tanstack/react-query';
import { ApiRequestError } from './api/request.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 4xx (not found, invalid) will not change on a retry; network and 5xx errors may.
      retry: (failureCount, error) =>
        !(error instanceof ApiRequestError && error.status >= 400 && error.status < 500) &&
        failureCount < 2,
      // Kept as long as the saved cache, so data not on screen is still saved for offline use.
      gcTime: 30 * DAY_MS,
    },
  },
});
