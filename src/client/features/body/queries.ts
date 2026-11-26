import { queryOptions } from '@tanstack/react-query';
import { bodyEntriesSchema } from '../../../shared/body.ts';
import { apiRequest } from '../../api/request.ts';

// Apart from api.ts, which needs the sync engine: the engine needs this one itself.
/** Every weigh-in and body fat entry (Future 11a), oldest first. */
export const bodyEntriesQuery = queryOptions({
  queryKey: ['body-entries'],
  queryFn: async () => (await apiRequest('/body-entries', { schema: bodyEntriesSchema })).entries,
});
