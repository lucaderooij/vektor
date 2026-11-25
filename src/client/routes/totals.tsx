import { createFileRoute } from '@tanstack/react-router';
import { TotalsScreen } from '../features/progress/TotalsScreen.tsx';

export const Route = createFileRoute('/totals')({
  component: TotalsScreen,
});
