import { queryOptions } from '@tanstack/react-query';
import { activeWorkoutSchema } from '../../../shared/workouts.ts';
import { apiRequest } from '../../api/request.ts';

// Apart from api.ts, which needs the sync engine: the engine needs this one itself.
export const activeWorkoutQuery = queryOptions({
  queryKey: ['workouts', 'active'],
  queryFn: async () =>
    (await apiRequest('/workouts/active', { schema: activeWorkoutSchema })).workout,
});
