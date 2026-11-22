import { createFileRoute, redirect } from '@tanstack/react-router';

// Workouts is the start screen in version 1 (a Home tab arrives later).
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    // TanStack Router's documented redirect pattern throws the redirect object.
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    throw redirect({ to: '/workouts', replace: true });
  },
});
