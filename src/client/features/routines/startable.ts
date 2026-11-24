import type { Routine } from '../../../shared/routines.ts';
import { occursOn } from '../../../shared/schedule.ts';

/** The routines a workout can be started from, those planned for today first. */
export function startable(
  routines: Routine[],
  today: string,
): { routine: Routine; today: boolean }[] {
  const all = routines
    .filter((routine) => routine.exercises.length > 0)
    .map((routine) => ({ routine, today: occursOn(routine.schedule, today) }));
  return [...all.filter((s) => s.today), ...all.filter((s) => !s.today)];
}
