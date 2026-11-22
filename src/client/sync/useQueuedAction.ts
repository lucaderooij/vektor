import { useCallback, useState } from 'react';
import { kickSync, outbox } from './index.ts';
import type { OpBody } from './ops.ts';

const asError = (value: unknown) => (value instanceof Error ? value : new Error(String(value)));

export interface QueuedAction<V, R> {
  mutate(vars: V, callbacks?: { onSuccess?: (result: R) => void; onSettled?: () => void }): void;
  isPending: boolean;
  error: Error | null;
  isError: boolean;
  reset(): void;
}

/**
 * A change saved on this device first and sent to the server by the sync engine. `build`
 * turns the input into ops (choosing ids and times now) and may throw to refuse it, e.g. a
 * duplicate name; that error is shown like a server error was before.
 */
export function useQueuedAction<V, R = undefined>(
  build: (vars: V) => { ops: OpBody[]; result: R },
): QueuedAction<V, R> {
  const [isPending, setPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const mutate = useCallback<QueuedAction<V, R>['mutate']>(
    (vars, callbacks) => {
      setError(null);
      let built: { ops: OpBody[]; result: R };
      try {
        built = build(vars);
      } catch (refusal) {
        setError(asError(refusal));
        callbacks?.onSettled?.();
        return;
      }
      setPending(true);
      outbox
        .enqueue(...built.ops)
        .then(() => {
          kickSync();
          callbacks?.onSuccess?.(built.result);
        })
        .catch((failure: unknown) => {
          setError(asError(failure));
        })
        .finally(() => {
          setPending(false);
          callbacks?.onSettled?.();
        });
    },
    [build],
  );

  return {
    mutate,
    isPending,
    error,
    isError: error !== null,
    reset: useCallback(() => {
      setError(null);
    }, []),
  };
}
