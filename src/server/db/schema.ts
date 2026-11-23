import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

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
    ...timestamps,
  },
  (t) => [
    unique('workouts_id_user_unique').on(t.id, t.userId),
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
    ...timestamps,
  },
  (t) => [
    check('user_settings_weight_unit_valid', sql`${t.weightUnit} in ('kg', 'lb')`),
    check('user_settings_effort_unit_valid', sql`${t.effortUnit} in ('rir', 'rpe')`),
    check('user_settings_theme_valid', sql`${t.theme} in ('dark', 'light')`),
    check('user_settings_language_valid', sql`${t.language} in ('en', 'nl')`),
    check(
      'user_settings_timezone_length',
      sql`${t.timezone} is null or char_length(${t.timezone}) between 1 and 64`,
    ),
  ],
);
