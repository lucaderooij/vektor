import { createFileRoute } from '@tanstack/react-router';
import { BodyweightExercisesScreen } from '../features/loads/BodyweightExercisesScreen.tsx';

export const Route = createFileRoute('/settings_/bodyweight-exercises')({
  component: BodyweightExercisesScreen,
});
