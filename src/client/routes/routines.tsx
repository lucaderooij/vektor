import { createFileRoute } from '@tanstack/react-router';
import { RoutinesScreen } from '../features/routines/RoutinesScreen.tsx';

export const Route = createFileRoute('/routines')({
  component: RoutinesScreen,
});
