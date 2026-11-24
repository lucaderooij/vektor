import type { TFunction } from 'i18next';
import type { Routine } from '../../../shared/routines.ts';
import { addDays, nextOccurrence, type Schedule } from '../../../shared/schedule.ts';
import { displayLocale, formatReps, workoutDate } from '../workouts/format.ts';

const noon = (date: string) => `${date}T12:00:00Z`;

// Any Monday; weekdays are counted from it.
const MONDAY = '2024-01-01';

/** The short or long name of an ISO weekday (1 = Monday), e.g. "Mon". */
export function weekdayName(day: number, language: string, width: 'short' | 'long'): string {
  return new Intl.DateTimeFormat(displayLocale(language), {
    weekday: width,
    timeZone: 'UTC',
  }).format(new Date(noon(addDays(MONDAY, day - 1))));
}

/** When a routine repeats: "Mon, Thu", "Every 3 days", "Every day" or "Doesn't repeat". */
export function scheduleText(schedule: Schedule, t: TFunction, language: string): string {
  switch (schedule.kind) {
    case 'none':
      return t('routines.noRepeat');
    case 'weekdays':
      return schedule.days.length === 7
        ? t('routines.everyDay')
        : schedule.days.map((day) => weekdayName(day, language, 'short')).join(', ');
    case 'interval':
      return schedule.everyDays === 1
        ? t('routines.everyDay')
        : t('routines.everyDays', { count: schedule.everyDays });
  }
}

/** A day seen from today: "today", "tomorrow", else the date like a workout's ("Thu 26 Nov"). */
export function dayText(date: string, today: string, t: TFunction, language: string): string {
  if (date === today) return t('routines.today');
  if (date === addDays(today, 1)) return t('routines.tomorrow');
  return workoutDate(noon(date), 'UTC', language, new Date(noon(today)));
}

/** Planned sets in one line: "3 sets planned · 80 × 8"; equal neighbours once. */
export function plannedText(
  sets: { weightKg: number | null; reps: number }[],
  weight: (kg: number) => string,
  t: TFunction,
): string {
  const texts = sets.map(({ weightKg, reps }) =>
    weightKg === null
      ? `${formatReps(reps)} ${t('routines.repsWord', { count: reps })}`
      : `${weight(weightKg)} × ${formatReps(reps)}`,
  );
  return t('workout.plannedSummary', {
    count: sets.length,
    sets: texts.filter((text, n) => text !== texts[n - 1]).join(', '),
  });
}

/** A routine in one line: "3 exercises · Next: today". */
export function routineSummary(
  routine: Routine,
  today: string,
  t: TFunction,
  language: string,
): string {
  const next = nextOccurrence(routine.schedule, today);
  return [
    t('routines.exercises', { count: routine.exercises.length }),
    ...(next === null ? [] : [t('routines.next', { day: dayText(next, today, t, language) })]),
  ].join(' · ');
}

/** How much a routine plans: "3 exercises · 9 sets". */
export function routineSize(routine: Routine, t: TFunction): string {
  return [
    t('routines.exercises', { count: routine.exercises.length }),
    t('history.sets', { count: routine.exercises.reduce((sum, e) => sum + e.sets.length, 0) }),
  ].join(' · ');
}
