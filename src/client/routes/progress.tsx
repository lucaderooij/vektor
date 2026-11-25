import { createFileRoute } from '@tanstack/react-router';
import { ProgressScreen } from '../features/progress/ProgressScreen.tsx';

export const Route = createFileRoute('/progress')({
  component: ProgressScreen,
});
