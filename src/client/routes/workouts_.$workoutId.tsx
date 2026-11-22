import { createFileRoute } from '@tanstack/react-router';
import { WorkoutDetailScreen } from '../features/workouts/WorkoutDetailScreen.tsx';

// A completed (or any) workout by id. The trailing underscore keeps it out of /workouts' layout.
export const Route = createFileRoute('/workouts_/$workoutId')({
  component: function WorkoutDetailRoute() {
    const { workoutId } = Route.useParams();
    return <WorkoutDetailScreen key={workoutId} workoutId={workoutId} />;
  },
});
