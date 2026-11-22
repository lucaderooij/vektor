import { createFileRoute } from '@tanstack/react-router';
import { ExercisesScreen } from '../features/exercises/ExercisesScreen.tsx';

export const Route = createFileRoute('/exercises')({
  component: ExercisesScreen,
});
