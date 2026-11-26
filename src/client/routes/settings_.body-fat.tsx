import { createFileRoute } from '@tanstack/react-router';
import { BodyEntriesScreen } from '../features/body/BodyEntriesScreen.tsx';

export const Route = createFileRoute('/settings_/body-fat')({
  component: () => <BodyEntriesScreen kind="bodyFat" />,
});
