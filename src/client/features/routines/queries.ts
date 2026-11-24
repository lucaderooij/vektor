import { queryOptions } from '@tanstack/react-query';
import { routineListSchema } from '../../../shared/routines.ts';
import { apiRequest } from '../../api/request.ts';

// Apart from api.ts, which needs the sync engine: the engine needs this one itself.
/** Every routine with its planned sets in one answer, so each is on the device offline. */
export const routinesQuery = queryOptions({
  queryKey: ['routines'],
  queryFn: async () => (await apiRequest('/routines', { schema: routineListSchema })).routines,
});
