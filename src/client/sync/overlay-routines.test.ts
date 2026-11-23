import { describe, expect, it } from 'vitest';
import type { PlannedSet, Routine } from '../../shared/routines.ts';
import { newOp, opSchema, type Op, type OpBody } from './ops.ts';
import { overlayRoutines } from './overlay.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [R1, R2, RE1, RE2, RE3, EX1, EX2] = [
  id(1),
  id(2),
  id(11),
  id(12),
  id(13),
  id(21),
  id(22),
] as const;

const ops = (...bodies: OpBody[]): Op[] => bodies.map((b, i) => newOp(b, 1_000 + i));
const set = (n: number, reps = 8): PlannedSet => ({ id: id(n), weightKg: 80, reps, rir: null });

const push = (): Routine => ({
  id: R1,
  name: 'Push',
  schedule: { kind: 'weekdays', days: [1] },
  exercises: [
    { id: RE1, exerciseId: EX1, name: 'Bench', position: 0, sets: [set(31)] },
    { id: RE2, exerciseId: EX2, name: 'Dip', position: 1, sets: [set(32), set(33)] },
  ],
});

const create: OpBody = { type: 'createRoutine', routineId: R2, name: 'Arms' };
const addRow: OpBody = {
  type: 'addRoutineExercise',
  routineId: R1,
  routineExerciseId: RE3,
  exerciseId: EX1,
  name: 'Row',
  sets: [set(34)],
};

/** The overlaid list, checked to be the same when every op is applied again. */
function overlaid(base: Routine[] | undefined, ...bodies: OpBody[]) {
  const once = overlayRoutines(base, ops(...bodies));
  if (once) expect(overlayRoutines(once, ops(...bodies))).toEqual(once);
  return once;
}

describe('overlayRoutines', () => {
  it('returns the same list when no routine changed here', () => {
    const base = [push()];
    expect(overlayRoutines(base, [])).toBe(base);
    expect(
      overlayRoutines(base, ops({ type: 'createExercise', exerciseId: EX1, name: 'Row' })),
    ).toBe(base);
  });

  it('knows nothing without the server list, except what was created here', () => {
    expect(overlayRoutines(undefined, [])).toBeUndefined();
    expect(
      overlayRoutines(
        undefined,
        ops({ type: 'updateRoutine', routineId: R1, patch: { name: 'X' } }),
      ),
    ).toBeUndefined();
    expect(overlayRoutines(undefined, ops(create))?.map((r) => r.name)).toEqual(['Arms']);
  });

  it('adds a created routine in name order, empty and not recurring', () => {
    const list = overlaid([push()], create);
    expect(list?.map((r) => r.name)).toEqual(['Arms', 'Push']);
    expect(list?.[0]).toEqual({ id: R2, name: 'Arms', schedule: { kind: 'none' }, exercises: [] });
  });

  it('does not double or reset a routine the server has already', () => {
    const list = overlaid([push()], { type: 'createRoutine', routineId: R1, name: 'Old name' });
    expect(list).toEqual([push()]);
  });

  it('changes the name or the schedule and keeps the other', () => {
    expect(
      overlaid([push()], { type: 'updateRoutine', routineId: R1, patch: { name: 'Pull' } })?.[0],
    ).toMatchObject({ name: 'Pull', schedule: { kind: 'weekdays', days: [1] } });
    expect(
      overlaid([push()], {
        type: 'updateRoutine',
        routineId: R1,
        patch: { schedule: { kind: 'none' } },
      })?.[0],
    ).toMatchObject({ name: 'Push', schedule: { kind: 'none' } });
  });

  it('sorts a renamed routine by its new name, ignoring case', () => {
    const legs: Routine = { ...push(), id: R2, name: 'legs' };
    const list = overlaid([legs, push()], {
      type: 'updateRoutine',
      routineId: R1,
      patch: { name: 'Abs' },
    });
    expect(list?.map((r) => r.name)).toEqual(['Abs', 'legs']);
  });

  it('keeps a deleted routine gone, whatever follows', () => {
    const list = overlaid(
      [push()],
      { type: 'deleteRoutine', routineId: R1 },
      { type: 'updateRoutine', routineId: R1, patch: { name: 'Back' } },
      addRow,
    );
    expect(list).toEqual([]);
  });

  it('adds an exercise with its sets at the end', () => {
    const exercises = overlaid([push()], addRow)?.[0]?.exercises;
    expect(exercises?.map((e) => [e.name, e.position])).toEqual([
      ['Bench', 0],
      ['Dip', 1],
      ['Row', 2],
    ]);
    expect(exercises?.[2]).toEqual({
      id: RE3,
      exerciseId: EX1,
      name: 'Row',
      position: 2,
      sets: [set(34)],
    });
  });

  it('replaces planned sets as a whole', () => {
    const sets = [set(32, 5), set(35)];
    const list = overlaid([push()], {
      type: 'setPlannedSets',
      routineId: R1,
      routineExerciseId: RE2,
      sets,
    });
    expect(list?.[0]?.exercises.map((e) => e.sets)).toEqual([[set(31)], sets]);
  });

  it('removes and reorders exercises', () => {
    const list = overlaid(
      [push()],
      addRow,
      { type: 'orderRoutineExercises', routineId: R1, routineExerciseIds: [RE3, RE1, RE2] },
      { type: 'removeRoutineExercise', routineId: R1, routineExerciseId: RE1 },
    );
    expect(list?.[0]?.exercises.map((e) => e.name)).toEqual(['Row', 'Dip']);
  });

  it('ignores refused changes and other routines', () => {
    const rejected = ops(addRow).map((op): Op => ({ ...op, status: 'rejected' }));
    expect(overlayRoutines([push()], rejected)).toEqual([push()]);
    expect(overlaid([push()], { ...addRow, routineId: R2 })).toEqual([push()]);
  });

  it('never changes the cached list', () => {
    const base = [push()];
    overlayRoutines(base, ops(create, addRow, { type: 'deleteRoutine', routineId: R1 }));
    expect(base).toEqual([push()]);

    // In another order than by name: also when every change is in the list already.
    const unsorted = [push(), { ...push(), id: R2, name: 'Arms' }];
    overlayRoutines(unsorted, ops(create));
    expect(unsorted.map((r) => r.name)).toEqual(['Push', 'Arms']);
  });
});

describe('routine ops', () => {
  it('survive being stored', () => {
    const bodies: OpBody[] = [
      create,
      {
        type: 'updateRoutine',
        routineId: R1,
        patch: { schedule: { kind: 'interval', everyDays: 3, startDate: '2026-11-24' } },
      },
      addRow,
      { type: 'setPlannedSets', routineId: R1, routineExerciseId: RE1, sets: [set(31)] },
    ];
    for (const op of ops(...bodies)) {
      expect(opSchema.parse(JSON.parse(JSON.stringify(op)))).toEqual(op);
    }
  });
});
