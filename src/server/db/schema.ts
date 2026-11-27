import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { SHARE_ORIGINS, STUDY_ROWS } from '../../shared/load.ts';
import { REMINDER_MOMENTS } from '../../shared/settings.ts';

const listed = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '));

// Design spec, section 7. IDs are client-generated UUIDs (idempotent creates, later offline
// sync); every table has created_at and updated_at. Child rows carry user_id too, and composite
// foreign keys (parent id, user_id) guarantee a child always belongs to its parent's user.

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  ...timestamps,
});

export const exercises = pgTable(
  'exercises',
  {
    id: uuid('id').primaryKey(),
    // Null for knowledge-base (library) exercises later.
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    source: text('source', { enum: ['custom', 'library'] })
      .notNull()
      .default('custom'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('exercises_user_name_unique').on(t.userId, sql`lower(${t.name})`),
    check('exercises_name_length', sql`char_length(${t.name}) between 1 and 80`),
    check('exercises_source_valid', sql`${t.source} in ('custom', 'library')`),
  ],
);

// The exercises whose records Progress shows (Future 9), at most MAX_FAVOURITES per user. The
// service checks that the exercise is the user's (a library exercise later has no owner).
export const favouriteExercises = pgTable(
  'favourite_exercises',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.exerciseId] }),
    index('favourite_exercises_exercise_idx').on(t.exerciseId),
  ],
);

// The user's own load of an exercise (Future 11b-1): only Bodyweight has a row, with the share of
// bodyweight it moves. Apart from the exercise: the knowledge base will make exercises the same for
// every user, and the share stays the user's.
export const exerciseLoads = pgTable(
  'exercise_loads',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    sharePct: smallint('share_pct').notNull(),
    origin: text('origin', { enum: SHARE_ORIGINS }).notNull(),
    studyRow: text('study_row', { enum: STUDY_ROWS }),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.exerciseId] }),
    index('exercise_loads_exercise_idx').on(t.exerciseId),
    check('exercise_loads_share_valid', sql`${t.sharePct} between 1 and 100`),
    check('exercise_loads_origin_valid', sql`${t.origin} in (${listed(SHARE_ORIGINS)})`),
    check(
      'exercise_loads_study_row_valid',
      sql`${t.studyRow} is null or ${t.studyRow} in (${listed(STUDY_ROWS)})`,
    ),
  ],
);

export const workouts = pgTable(
  'workouts',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    // Null while the workout is in progress.
    endedAt: timestamp('ended_at', { withTimezone: true }),
    // IANA timezone the workout was logged in, e.g. Europe/Amsterdam.
    timezone: text('timezone').notNull(),
    // The routine it was started from (Future 6), by its name then; the id goes when it is deleted.
    routineId: uuid('routine_id'),
    routineName: text('routine_name'),
    ...timestamps,
  },
  (t) => [
    unique('workouts_id_user_unique').on(t.id, t.userId),
    // The migration clears only routine_id ("on delete set null (routine_id)"): Drizzle can't say
    // that, and clearing user_id too would be refused.
    foreignKey({
      name: 'workouts_routine_fk',
      columns: [t.routineId, t.userId],
      foreignColumns: [routines.id, routines.userId],
    }).onDelete('set null'),
    index('workouts_routine_idx').on(t.routineId),
    check(
      'workouts_routine_name_length',
      sql`${t.routineName} is null or char_length(${t.routineName}) between 1 and 80`,
    ),
    check('workouts_routine_named', sql`${t.routineId} is null or ${t.routineName} is not null`),
    uniqueIndex('workouts_one_in_progress_per_user')
      .on(t.userId)
      .where(sql`${t.endedAt} is null`),
    index('workouts_user_started_idx').on(t.userId, t.startedAt.desc()),
    check('workouts_ends_after_start', sql`${t.endedAt} is null or ${t.endedAt} >= ${t.startedAt}`),
  ],
);

export const workoutExercises = pgTable(
  'workout_exercises',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    workoutId: uuid('workout_id').notNull(),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
    ...timestamps,
  },
  (t) => [
    foreignKey({
      name: 'workout_exercises_workout_fk',
      columns: [t.workoutId, t.userId],
      foreignColumns: [workouts.id, workouts.userId],
    }).onDelete('cascade'),
    unique('workout_exercises_id_user_unique').on(t.id, t.userId),
    index('workout_exercises_workout_idx').on(t.workoutId),
    index('workout_exercises_exercise_idx').on(t.exerciseId),
    check('workout_exercises_position_valid', sql`${t.position} >= 0`),
  ],
);

export const sets = pgTable(
  'sets',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    workoutExerciseId: uuid('workout_exercise_id').notNull(),
    position: integer('position').notNull(),
    // Added load in kg; 0 = bodyweight only. 4 decimals, so pounds survive (shared/units.ts).
    weightKg: numeric('weight_kg', { precision: 8, scale: 4 }).notNull(),
    reps: integer('reps').notNull(),
    // RIR-based RPE (RIR = 10 − RPE), Zourdos et al. 2016, J Strength Cond Res 30(1):267–275.
    rpe: numeric('rpe', { precision: 3, scale: 1 }),
    ...timestamps,
  },
  (t) => [
    foreignKey({
      name: 'sets_workout_exercise_fk',
      columns: [t.workoutExerciseId, t.userId],
      foreignColumns: [workoutExercises.id, workoutExercises.userId],
    }).onDelete('cascade'),
    index('sets_workout_exercise_idx').on(t.workoutExerciseId),
    check('sets_position_valid', sql`${t.position} >= 0`),
    check('sets_weight_valid', sql`${t.weightKg} >= 0`),
    check('sets_reps_valid', sql`${t.reps} >= 0`),
    check(
      'sets_rpe_valid',
      sql`${t.rpe} is null or (${t.rpe} between 1 and 10 and ${t.rpe} * 2 = trunc(${t.rpe} * 2))`,
    ),
  ],
);

// What the routine planned for an exercise of a workout (Future 6): a copy, as in
// `routine_sets`, so the workout keeps its plan when the routine changes or is deleted.
export const plannedSets = pgTable(
  'planned_sets',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    workoutExerciseId: uuid('workout_exercise_id').notNull(),
    position: integer('position').notNull(),
    weightKg: numeric('weight_kg', { precision: 8, scale: 4 }),
    reps: integer('reps').notNull(),
    rpe: numeric('rpe', { precision: 3, scale: 1 }),
    ...timestamps,
  },
  (t) => [
    foreignKey({
      name: 'planned_sets_workout_exercise_fk',
      columns: [t.workoutExerciseId, t.userId],
      foreignColumns: [workoutExercises.id, workoutExercises.userId],
    }).onDelete('cascade'),
    index('planned_sets_workout_exercise_idx').on(t.workoutExerciseId),
    check('planned_sets_position_valid', sql`${t.position} >= 0`),
    check('planned_sets_weight_valid', sql`${t.weightKg} is null or ${t.weightKg} >= 0`),
    check('planned_sets_reps_valid', sql`${t.reps} >= 1`),
    check(
      'planned_sets_rpe_valid',
      sql`${t.rpe} is null or (${t.rpe} between 1 and 10 and ${t.rpe} * 2 = trunc(${t.rpe} * 2))`,
    ),
  ],
);

// A planned workout (Future 5). Names needn't be unique. The schedule columns hold Schedule
// (shared/schedule.ts): exactly those of its kind are filled.
export const routines = pgTable(
  'routines',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    scheduleKind: text('schedule_kind', { enum: ['none', 'weekdays', 'interval'] })
      .notNull()
      .default('none'),
    // ISO weekdays: 1 = Monday … 7 = Sunday.
    scheduleWeekdays: integer('schedule_weekdays').array(),
    scheduleIntervalDays: integer('schedule_interval_days'),
    scheduleStart: date('schedule_start', { mode: 'string' }),
    ...timestamps,
  },
  (t) => [
    unique('routines_id_user_unique').on(t.id, t.userId),
    index('routines_user_idx').on(t.userId),
    check('routines_name_length', sql`char_length(${t.name}) between 1 and 80`),
    // Every comparison is guarded by "is not null": a check that comes out null would pass.
    check(
      'routines_schedule_valid',
      sql`case ${t.scheduleKind}
        when 'none' then ${t.scheduleWeekdays} is null and ${t.scheduleIntervalDays} is null
          and ${t.scheduleStart} is null
        when 'weekdays' then ${t.scheduleWeekdays} is not null
          and cardinality(${t.scheduleWeekdays}) between 1 and 7
          and ${t.scheduleWeekdays} <@ array[1, 2, 3, 4, 5, 6, 7]
          and ${t.scheduleIntervalDays} is null and ${t.scheduleStart} is null
        when 'interval' then ${t.scheduleWeekdays} is null
          and ${t.scheduleIntervalDays} is not null
          and ${t.scheduleIntervalDays} between 1 and 365 and ${t.scheduleStart} is not null
        else false end`,
    ),
  ],
);

export const routineExercises = pgTable(
  'routine_exercises',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    routineId: uuid('routine_id').notNull(),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
    ...timestamps,
  },
  (t) => [
    foreignKey({
      name: 'routine_exercises_routine_fk',
      columns: [t.routineId, t.userId],
      foreignColumns: [routines.id, routines.userId],
    }).onDelete('cascade'),
    unique('routine_exercises_id_user_unique').on(t.id, t.userId),
    index('routine_exercises_routine_idx').on(t.routineId),
    index('routine_exercises_exercise_idx').on(t.exerciseId),
    check('routine_exercises_position_valid', sql`${t.position} >= 0`),
  ],
);

export const routineSets = pgTable(
  'routine_sets',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    routineExerciseId: uuid('routine_exercise_id').notNull(),
    position: integer('position').notNull(),
    // As in `sets`, but weight and effort may be left open (null).
    weightKg: numeric('weight_kg', { precision: 8, scale: 4 }),
    reps: integer('reps').notNull(),
    rpe: numeric('rpe', { precision: 3, scale: 1 }),
    ...timestamps,
  },
  (t) => [
    foreignKey({
      name: 'routine_sets_routine_exercise_fk',
      columns: [t.routineExerciseId, t.userId],
      foreignColumns: [routineExercises.id, routineExercises.userId],
    }).onDelete('cascade'),
    index('routine_sets_routine_exercise_idx').on(t.routineExerciseId),
    check('routine_sets_position_valid', sql`${t.position} >= 0`),
    check('routine_sets_weight_valid', sql`${t.weightKg} is null or ${t.weightKg} >= 0`),
    check('routine_sets_reps_valid', sql`${t.reps} >= 1`),
    check(
      'routine_sets_rpe_valid',
      sql`${t.rpe} is null or (${t.rpe} between 1 and 10 and ${t.rpe} * 2 = trunc(${t.rpe} * 2))`,
    ),
  ],
);

// Per-user display choices (Future 2). No row means the defaults in shared/settings.ts.
export const userSettings = pgTable(
  'user_settings',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    weightUnit: text('weight_unit', { enum: ['kg', 'lb'] })
      .notNull()
      .default('kg'),
    effortUnit: text('effort_unit', { enum: ['rir', 'rpe'] })
      .notNull()
      .default('rir'),
    theme: text('theme', { enum: ['dark', 'light'] })
      .notNull()
      .default('dark'),
    language: text('language', { enum: ['en', 'nl'] })
      .notNull()
      .default('en'),
    // The device's IANA timezone, saved automatically (Future 3); null until one is known.
    timezone: text('timezone'),
    // What the totals on the Progress tab cover (Future 8).
    totalsPeriod: text('totals_period', { enum: ['all', 'year', 'month', 'days30'] })
      .notNull()
      .default('all'),
    // The body profile (Future 11a); every field may be empty.
    sex: text('sex', { enum: ['female', 'male', 'unstated'] })
      .notNull()
      .default('unstated'),
    heightCm: numeric('height_cm', { precision: 5, scale: 2 }),
    birthDate: date('birth_date', { mode: 'string' }),
    weightReminderOn: boolean('weight_reminder_on').notNull().default(false),
    weightReminderDays: integer('weight_reminder_days').notNull().default(7),
    weightReminderSkippedOn: date('weight_reminder_skipped_on', { mode: 'string' }),
    bodyFatReminderOn: boolean('body_fat_reminder_on').notNull().default(false),
    bodyFatReminderDays: integer('body_fat_reminder_days').notNull().default(30),
    bodyFatReminderSkippedOn: date('body_fat_reminder_skipped_on', { mode: 'string' }),
    // When each reminder asks, and weekly on an ISO weekday (null: every N days) (Future 11a-2).
    weightReminderMoment: text('weight_reminder_moment', { enum: REMINDER_MOMENTS })
      .notNull()
      .default('open'),
    weightReminderWeekday: smallint('weight_reminder_weekday'),
    bodyFatReminderMoment: text('body_fat_reminder_moment', { enum: REMINDER_MOMENTS })
      .notNull()
      .default('open'),
    bodyFatReminderWeekday: smallint('body_fat_reminder_weekday'),
    ...timestamps,
  },
  (t) => [
    check('user_settings_weight_unit_valid', sql`${t.weightUnit} in ('kg', 'lb')`),
    check('user_settings_effort_unit_valid', sql`${t.effortUnit} in ('rir', 'rpe')`),
    check('user_settings_theme_valid', sql`${t.theme} in ('dark', 'light')`),
    check('user_settings_language_valid', sql`${t.language} in ('en', 'nl')`),
    check(
      'user_settings_totals_period_valid',
      sql`${t.totalsPeriod} in ('all', 'year', 'month', 'days30')`,
    ),
    check(
      'user_settings_timezone_length',
      sql`${t.timezone} is null or char_length(${t.timezone}) between 1 and 64`,
    ),
    check('user_settings_sex_valid', sql`${t.sex} in ('female', 'male', 'unstated')`),
    check(
      'user_settings_height_valid',
      sql`${t.heightCm} is null or ${t.heightCm} between 100 and 250`,
    ),
    check(
      'user_settings_birth_date_valid',
      sql`${t.birthDate} is null or ${t.birthDate} >= '1900-01-01'`,
    ),
    check(
      'user_settings_reminder_days_valid',
      sql`${t.weightReminderDays} between 1 and 90 and ${t.bodyFatReminderDays} between 1 and 90`,
    ),
    check(
      'user_settings_reminder_moment_valid',
      sql`${t.weightReminderMoment} in ('open', 'morning', 'workoutStart', 'workoutEnd') and ${t.bodyFatReminderMoment} in ('open', 'morning', 'workoutStart', 'workoutEnd')`,
    ),
    check(
      'user_settings_reminder_weekday_valid',
      sql`(${t.weightReminderWeekday} is null or ${t.weightReminderWeekday} between 1 and 7) and (${t.bodyFatReminderWeekday} is null or ${t.bodyFatReminderWeekday} between 1 and 7)`,
    ),
  ],
);

// A weigh-in or body fat entry (Future 11a): one per user, kind and day. Weight in kg with 4
// decimals as set weights; body fat in % with 1.
export const bodyEntries = pgTable(
  'body_entries',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['weight', 'body_fat'] }).notNull(),
    measuredOn: date('measured_on', { mode: 'string' }).notNull(),
    value: numeric('value', { precision: 8, scale: 4 }).notNull(),
    ...timestamps,
  },
  (t) => [
    unique('body_entries_user_kind_day_unique').on(t.userId, t.kind, t.measuredOn),
    check('body_entries_kind_valid', sql`${t.kind} in ('weight', 'body_fat')`),
    check(
      'body_entries_value_valid',
      sql`case ${t.kind}
        when 'weight' then ${t.value} between 20 and 400
        when 'body_fat' then ${t.value} between 2 and 70 and ${t.value} * 10 = trunc(${t.value} * 10)
        else false end`,
    ),
    check('body_entries_measured_on_valid', sql`${t.measuredOn} >= '1900-01-01'`),
  ],
);
