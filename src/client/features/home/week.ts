import type { PlannedSet, Routine } from '../../../shared/routines.ts';
import { addDays, isoWeekday, nextOccurrence, occursOn } from '../../../shared/schedule.ts';
import { volumeLoad } from '../../../shared/volume.ts';
import type { LastTime, WorkoutDetail } from '../../../shared/workouts.ts';
import { workoutDay } from '../workouts/format.ts';

/*
 * The week on the Home tab (Future 7): what is planned per day, what was completed, and both added
 * up. Everything here can be checked against Routines and History.
 */

/** A routine planned on a day, with the workout that did it. */
export interface Session {
  routine: Routine;
  /** Null: still to do. */
  workout: WorkoutDetail | null;
}

export interface Day {
  date: string;
  sessions: Session[];
  /** Completed workouts that aren't one of the sessions. */
  others: WorkoutDetail[];
}

/** The days, Monday to Sunday, of the week a date is in. */
export function weekOf(date: string): string[] {
  const monday = addDays(date, 1 - isoWeekday(date));
  return Array.from({ length: 7 }, (_, n) => addDays(monday, n));
}

const byStart = (a: WorkoutDetail, b: WorkoutDetail) =>
  Date.parse(a.startedAt) - Date.parse(b.startedAt);

const hasExercises = (routine: Routine) => routine.exercises.length > 0;

/** The week around today. A session is done by a workout from its routine on its own day. */
export function homeWeek(today: string, routines: Routine[], workouts: WorkoutDetail[]): Day[] {
  const dated = [...workouts].sort(byStart).map((workout) => ({
    workout,
    date: workoutDay(workout),
  }));
  return weekOf(today).map((date) => {
    const done = dated.filter((d) => d.date === date).map((d) => d.workout);
    const sessions = routines
      .filter((routine) => hasExercises(routine) && occursOn(routine.schedule, date))
      .map((routine) => ({
        routine,
        workout: done.find((w) => w.routine?.id === routine.id) ?? null,
      }));
    return {
      date,
      sessions,
      others: done.filter((w) => !sessions.some((s) => s.workout === w)),
    };
  });
}

/** The workouts completed on a day, in the order they were trained. */
export function completedOn(day: Day): WorkoutDetail[] {
  const planned = day.sessions.flatMap((s) => (s.workout === null ? [] : [s.workout]));
  return [...planned, ...day.others].sort(byStart);
}

/** How many sessions of a day Home lists. */
const LISTED = 3;

/**
 * What Home lists of a day: the sessions still to do, then the workouts completed last, newest
 * first. The others can be started all the same, and are in History.
 */
export function todayRows(day: Day): { planned: Session[]; completed: WorkoutDetail[] } {
  const planned = day.sessions.filter((session) => session.workout === null).slice(0, LISTED);
  return {
    planned,
    completed: completedOn(day)
      .reverse()
      .slice(0, LISTED - planned.length),
  };
}

const setsOf = (workout: WorkoutDetail) => workout.exercises.flatMap((e) => e.sets);

const atOrLast = (sets: { weightKg: number }[], n: number) =>
  sets[Math.min(n, sets.length - 1)]?.weightKg;

/** Planned sets with the weight they count with; null: not known. */
function weighed(
  planned: PlannedSet[],
  ...sources: { weightKg: number }[][]
): { weightKg: number | null; reps: number }[] {
  return planned.map(({ weightKg, reps }, n) => ({
    weightKg:
      weightKg ?? sources.map((sets) => atOrLast(sets, n)).find((w) => w !== undefined) ?? null,
    reps,
  }));
}

function plannedSets({ routine, workout }: Session, lastTimes: LastTime[]) {
  const last = (exerciseId: string) =>
    lastTimes.find((l) => l.exerciseId === exerciseId)?.sets ?? [];
  return workout === null
    ? routine.exercises.flatMap((e) => weighed(e.sets, last(e.exerciseId)))
    : workout.exercises.flatMap((e) => weighed(e.plannedSets ?? [], e.sets, last(e.exerciseId)));
}

/** The week added up: completed against planned. */
export function totals(days: Day[], lastTimes: LastTime[]) {
  const workouts = days.flatMap(completedOn);
  const sessions = days.flatMap((day) => day.sessions);
  const planned = sessions.flatMap((session) => plannedSets(session, lastTimes));
  const known = planned.flatMap(({ weightKg, reps }) =>
    weightKg === null ? [] : [{ weightKg, reps }],
  );
  return {
    workouts: { done: workouts.length, planned: sessions.length },
    volumeKg: { done: volumeLoad(workouts.flatMap(setsOf)), planned: volumeLoad(known) },
    /** Planned sets that aren't in the planned volume: their weight isn't known. */
    uncounted: planned.length - known.length,
  };
}

/** The first session planned after today. */
export function nextSession(
  today: string,
  routines: Routine[],
): { routine: Routine; date: string } | null {
  let next: { routine: Routine; date: string } | null = null;
  for (const routine of routines.filter(hasExercises)) {
    const date = nextOccurrence(routine.schedule, addDays(today, 1));
    if (date !== null && (next === null || date < next.date)) next = { routine, date };
  }
  return next;
}

/** What can be started: today's sessions still to do, and every other routine with exercises. */
export function startChoices(
  today: Day,
  routines: Routine[],
): { planned: Routine[]; others: Routine[] } {
  const planned = today.sessions.filter((s) => s.workout === null).map((s) => s.routine);
  return {
    planned,
    others: routines.filter((r) => hasExercises(r) && !planned.includes(r)),
  };
}
