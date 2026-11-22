import { QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiRequestError } from './api/request.ts';

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({
    // A request that couldn't reach the server (after its retries): check the server now, so
    // "Can't reach Vektor" shows at once rather than at the next periodic health check.
    onError: (error, query) => {
      if (query.queryKey[0] === 'health') return;
      if (error instanceof ApiRequestError && error.code === 'network') {
        // Several requests failing together must not keep restarting a check in flight.
        void queryClient.invalidateQueries({ queryKey: ['health'] }, { cancelRefetch: false });
      }
    },
  }),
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
