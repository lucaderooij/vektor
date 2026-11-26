import { createFileRoute } from '@tanstack/react-router';
import { BadgesScreen } from '../features/badges/BadgesScreen.tsx';

export const Route = createFileRoute('/badges')({
  component: BadgesScreen,
});
