import type { BodyEntry, BodyKind } from '../../../shared/body.ts';
import type { OpBody } from '../../sync/ops.ts';

export interface NewBodyEntry {
  kind: BodyKind;
  measuredOn: string;
  value: number;
}

/**
 * The op that adds an entry. One entry per kind per day: on a day that has one, its value is
 * replaced instead (the owner approved, 2026-11-26).
 */
export function buildAddBodyEntry(entries: BodyEntry[], input: NewBodyEntry): OpBody {
  const taken = entries.find((e) => e.kind === input.kind && e.measuredOn === input.measuredOn);
  if (taken) return { type: 'updateBodyEntry', entryId: taken.id, patch: { value: input.value } };
  return { type: 'addBodyEntry', entryId: crypto.randomUUID(), ...input };
}
