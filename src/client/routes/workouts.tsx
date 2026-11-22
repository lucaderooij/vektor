import { createFileRoute } from '@tanstack/react-router';
import { WorkoutsScreen } from '../features/workouts/WorkoutsScreen.tsx';

export const Route = createFileRoute('/workouts')({
  component: WorkoutsScreen,
});
