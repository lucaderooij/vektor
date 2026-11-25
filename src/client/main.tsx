import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createRouter } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './i18n/index.ts';
import { queryClient } from './queryClient.ts';
import { routeTree } from './routeTree.gen.ts';
import './styles/app.css';
import { initSync } from './sync/index.ts';

const router = createRouter({
  routeTree,
  context: {},
  // Going back leads to the place one left.
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element');

async function start(root: HTMLElement) {
  // Show this device's saved data and unsynced changes from the first frame, but never wait
  // more than a second for storage.
  await Promise.race([
    initSync().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 1000)),
  ]);
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}

void start(rootElement);
