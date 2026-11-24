import { MAX_PLANNED_SETS, type PlannedSet } from '../../../shared/routines.ts';

type Values = Omit<PlannedSet, 'id'>;

const valuesOf = ({ weightKg, reps, rir }: Values): Values => ({ weightKg, reps, rir });

/** What an added exercise starts with: a starting point to change, not advice. */
export function newPlan(): PlannedSet[] {
  return Array.from({ length: 3 }, () => ({
    id: crypto.randomUUID(),
    weightKg: null,
    reps: 8,
    rir: null,
  }));
}

/** The sets with a copy of the last one added. */
export function withSetAdded(sets: PlannedSet[]): PlannedSet[] {
  const last = sets.at(-1);
  if (!last || sets.length >= MAX_PLANNED_SETS) return sets;
  return [...sets, { id: crypto.randomUUID(), ...valuesOf(last) }];
}

/** True when every set plans the same. */
export function allEqual(sets: PlannedSet[]): boolean {
  const [first] = sets;
  return sets.every(
    (s) => s.weightKg === first?.weightKg && s.reps === first.reps && s.rir === first.rir,
  );
}

/** New values for one set, or for all of them. */
export function withSetChanged(
  sets: PlannedSet[],
  id: string,
  values: Values,
  all: boolean,
): PlannedSet[] {
  return sets.map((s) => (all || s.id === id ? { id: s.id, ...valuesOf(values) } : s));
}

/** Without one set; the last one stays (remove the exercise instead). */
export function withSetRemoved(sets: PlannedSet[], id: string): PlannedSet[] {
  return sets.length === 1 ? sets : sets.filter((s) => s.id !== id);
}
