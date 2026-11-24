import { createFileRoute } from '@tanstack/react-router';
import { RoutineScreen } from '../features/routines/RoutineScreen.tsx';

// One routine. The trailing underscore keeps it out of /routines' layout.
export const Route = createFileRoute('/routines_/$routineId')({
  component: function RoutineRoute() {
    const { routineId } = Route.useParams();
    return <RoutineScreen key={routineId} routineId={routineId} />;
  },
});
