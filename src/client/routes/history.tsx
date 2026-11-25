import { createFileRoute } from '@tanstack/react-router';
import { historySearchSchema, type HistorySearch } from '../features/workouts/history.ts';
import { HistoryScreen } from '../features/workouts/HistoryScreen.tsx';

export const Route = createFileRoute('/history')({
  validateSearch: (search): HistorySearch => historySearchSchema.parse(search),
  component: function HistoryRoute() {
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
      <HistoryScreen
        search={search}
        onChange={(change) => {
          void navigate({
            search: (before) => ({ ...before, ...change }),
            // One step back leaves the page, however often it was sorted and filtered.
            replace: true,
            resetScroll: false,
          });
        }}
      />
    );
  },
});
