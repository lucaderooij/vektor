import { createFileRoute } from '@tanstack/react-router';
import { ActiveWorkoutScreen } from '../features/workouts/ActiveWorkoutScreen.tsx';

// The workout in progress (one at a time).
export const Route = createFileRoute('/workout')({
  component: ActiveWorkoutScreen,
});
