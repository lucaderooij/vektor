import { describe, expect, it } from 'vitest';
import type { Routine } from '../../../shared/routines.ts';
import type { Schedule } from '../../../shared/schedule.ts';
import { startable } from './startable.ts';

const TODAY = '2026-11-24'; // A Tuesday.

function routine(name: string, schedule: Schedule = { kind: 'none' }, exercises = 1): Routine {
  return {
    id: name,
    name,
    schedule,
    exercises: Array.from({ length: exercises }, (_, position) => ({
      id: `${name}-${String(position)}`,
      exerciseId: 'e',
      name: 'Bench press',
      position,
      sets: [],
    })),
  };
}

describe('startable', () => {
  it("puts the routines planned for today first, and keeps each group's order", () => {
    const list = [
      routine('Arms'),
      routine('Legs', { kind: 'weekdays', days: [1, 4] }),
      routine('Pull', { kind: 'weekdays', days: [2] }),
      routine('Push', { kind: 'interval', everyDays: 3, startDate: '2026-11-21' }),
    ];

    expect(startable(list, TODAY).map((s) => [s.routine.name, s.today])).toEqual([
      ['Pull', true],
      ['Push', true],
      ['Arms', false],
      ['Legs', false],
    ]);
  });

  it('leaves out routines without exercises', () => {
    expect(startable([routine('Empty', { kind: 'none' }, 0)], TODAY)).toEqual([]);
  });
});
