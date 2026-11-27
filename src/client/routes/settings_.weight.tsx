import { createFileRoute } from '@tanstack/react-router';
import { BodyEntriesScreen } from '../features/body/BodyEntriesScreen.tsx';

export const Route = createFileRoute('/settings_/weight')({
  component: () => <BodyEntriesScreen kind="weight" />,
});
