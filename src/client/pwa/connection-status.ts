import { createContext, useContext } from 'react';

export interface ConnectionStatus {
  kind: 'offline' | 'unreachable' | 'syncing';
  /** Changes on this device the server doesn't have yet. */
  pending: number;
}

export const ConnectionStatusContext = createContext<ConnectionStatus | null>(null);

/** What to say about the connection; null when there is nothing to say. */
export function useConnectionStatus(): ConnectionStatus | null {
  return useContext(ConnectionStatusContext);
}
