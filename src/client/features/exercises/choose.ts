import type { Exercise } from '../../../shared/exercises.ts';
import type { OpBody } from '../../sync/ops.ts';

/** What the picker gives back: an exercise from the list, or a name to create one with. */
export type ExerciseChoice = { id: string; name: string } | { newName: string };

/** The chosen exercise, and the op that creates it first when no exercise has the name yet. */
export function chooseExercise(
  list: Exercise[] | undefined,
  choice: ExerciseChoice,
): { chosen: { id: string; name: string }; ops: OpBody[] } {
  if ('id' in choice) return { chosen: { id: choice.id, name: choice.name }, ops: [] };
  const name = choice.newName.trim();
  const existing = list?.find((e) => e.name.toLowerCase() === name.toLowerCase());
  if (existing) return { chosen: { id: existing.id, name: existing.name }, ops: [] };
  const id = crypto.randomUUID();
  return { chosen: { id, name }, ops: [{ type: 'createExercise', exerciseId: id, name }] };
}
