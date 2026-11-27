import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import type { BodyEntry, UpdateBodyEntry } from '../../../shared/body.ts';
import { overlayBodyEntries } from '../../sync/overlay.ts';
import { useOutbox } from '../../sync/useOutbox.ts';
import { useQueuedAction } from '../../sync/useQueuedAction.ts';
import { buildAddBodyEntry, type NewBodyEntry } from './entries.ts';
import { bodyEntriesQuery } from './queries.ts';

/** The weigh-ins and body fat entries, oldest first, with this device's unsynced changes. */
export function useBodyEntries() {
  const query = useQuery(bodyEntriesQuery);
  const { ops } = useOutbox();
  const data = useMemo(() => overlayBodyEntries(query.data, ops), [query.data, ops]);
  const missing = data === undefined;
  return { data, isPending: missing && query.isPending, isError: missing && query.isError };
}

/** Adds an entry, or replaces the value of that kind's entry on the same day. */
export function useAddBodyEntry() {
  const { data } = useBodyEntries();
  const build = useCallback(
    (input: NewBodyEntry) => ({ ops: [buildAddBodyEntry(data ?? [], input)], result: undefined }),
    [data],
  );
  return useQueuedAction(build);
}

export function useUpdateBodyEntry() {
  return useQueuedAction(({ entry, patch }: { entry: BodyEntry; patch: UpdateBodyEntry }) => ({
    ops: [{ type: 'updateBodyEntry', entryId: entry.id, patch }],
    result: undefined,
  }));
}

export function useDeleteBodyEntry() {
  return useQueuedAction((entry: BodyEntry) => ({
    ops: [{ type: 'deleteBodyEntry', entryId: entry.id }],
    result: undefined,
  }));
}
