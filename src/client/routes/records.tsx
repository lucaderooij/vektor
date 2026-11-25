import { createFileRoute } from '@tanstack/react-router';
import { RecordsScreen } from '../features/records/RecordsScreen.tsx';

export const Route = createFileRoute('/records')({
  component: RecordsScreen,
});
