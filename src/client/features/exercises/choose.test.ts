import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../../shared/exercises.ts';
import { chooseExercise } from './choose.ts';

const AT = '2026-11-24T08:00:00.000Z';
const bench: Exercise = {
  id: '00000000-0000-4000-8000-0000000000e1',
  name: 'Bench press',
  createdAt: AT,
  updatedAt: AT,
};

describe('chooseExercise', () => {
  it('takes an existing exercise as it is', () => {
    expect(chooseExercise([bench], { id: bench.id, name: bench.name })).toEqual({
      chosen: { id: bench.id, name: 'Bench press' },
      ops: [],
    });
  });

  it('creates one for a new name, trimmed', () => {
    const { chosen, ops } = chooseExercise([bench], { newName: '  Row ' });

    expect(chosen.name).toBe('Row');
    expect(ops).toEqual([{ type: 'createExercise', exerciseId: chosen.id, name: 'Row' }]);
  });

  it('uses the exercise that has the typed name already', () => {
    expect(chooseExercise([bench], { newName: ' bench PRESS ' })).toEqual({
      chosen: { id: bench.id, name: 'Bench press' },
      ops: [],
    });
  });

  it('creates one when the list is not known', () => {
    expect(chooseExercise(undefined, { newName: 'Row' }).ops).toHaveLength(1);
  });
});
