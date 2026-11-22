import { QueryClient } from '@tanstack/react-query';
import { ApiRequestError } from './api/request.ts';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 4xx (not found, invalid) will not change on a retry; network and 5xx errors may.
      retry: (failureCount, error) =>
        !(error instanceof ApiRequestError && error.status >= 400 && error.status < 500) &&
        failureCount < 2,
      // Never dropped while the app runs, so data not on screen is still saved for offline use;
      // the saved cache's own age limit bounds it. (A finite value over ~24.8 days would
      // overflow setTimeout and drop inactive queries at once.)
      gcTime: Infinity,
    },
  },
});
