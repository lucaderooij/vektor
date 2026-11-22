import { useSyncExternalStore } from 'react';
import { outbox } from './index.ts';
import type { OutboxSnapshot } from './outbox.ts';

const subscribe = (listener: () => void) => outbox.subscribe(listener);
const snapshot = () => outbox.snapshot();

/** This device's unsynced and recently synced changes; re-renders when they change. */
export function useOutbox(): OutboxSnapshot {
  return useSyncExternalStore(subscribe, snapshot);
}
