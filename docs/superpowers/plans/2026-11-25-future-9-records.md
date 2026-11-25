# Future 9: Personal Records and Favourites Implementation Plan

> **For agentic workers:** executed inline (superpowers:executing-plans), test first.

**Goal:** Records of up to 5 favourited exercises on Progress, and a page with every exercise's.

**Architecture:** A workout's row also says what was lifted, so the device works the records out, with
its own changes. Favourites are a table; on the device one op laid over the exercise list.

**Spec:** docs/superpowers/specs/2026-11-25-future-9-records-design.md

## Global constraints

One additive migration; no new dependency; strings in `en.json` and `nl.json`; 44 px targets; 320 px;
axe in both themes; explanations behind an i with their sources; no test loosened.

## Review focus

- Rows saved by the version before (no `lifts`): not known, never "no records".
- A record's workout edited or deleted offline: the one before it counts at once.
- An exercise twice in a workout; a set of 0 reps; more than 10 reps; bodyweight and added weight mixed.
- A favourite whose exercise was created offline under a name the server already has.
- A sixth favourite: on the device, on the server, and from two devices.

### Task 1: What was lifted, and the estimate

`src/shared/one-rep-max.ts`: `estimateOneRepMax(weightKg, reps): number | null`.
`src/shared/workouts.ts`: `liftSchema`, `Lift = { exerciseId, sets: [number, number][] }`,
`workoutRowSchema.lifts` optional. Server `listWorkoutRows`; `rowOf` in `overlay.ts`.

- [x] Failing tests (one-rep-max, history, overlay-rows: the server's and the device's row are equal) →
      implement → pass → commit

### Task 2: Records

`src/client/features/records/records.ts`: `recordsOf(rows: WorkoutRow[]): Map<string, ExerciseRecords> |
undefined`; `ExerciseRecords = { heaviest, oneRepMax, bodyweight }`, each a `RecordSet | null`
(`{ weightKg, reps, startedAt, timezone }`; `oneRepMax` also `estimateKg`).

- [x] Failing tests → implement → pass → commit

### Task 3: Favourites on the server

`favouriteExercises` in `schema.ts`, migration `0007_favourite-exercises.sql`. `MAX_FAVOURITES = 3` (5 until the owner's third check) and
`Exercise.favourite` (optional) in `shared/exercises.ts`. Service `addFavourite`, `removeFavourite`;
routes `PUT`/`DELETE /:id/favourite`.

- [x] Failing tests (service, routes, schema) → implement → pass → commit

### Task 4: Favourites on the device

Op `setFavourite { exerciseId, favourite }` in `ops.ts`; `toRequest`; `replaceExerciseId`;
`overlayExercises`. Hook `useSetFavourite` in `exercises/api.ts`.

- [x] Failing tests (engine, outbox, overlay) → implement → pass → commit

### Task 5: Screens

`records/{api,format}.ts`, `records/RecordsScreen.tsx`, `records/FavouriteRecords.tsx`,
`routes/records.tsx`, Progress, AppShell, strings.

- [x] Failing tests (format) → implement → pass → commit

### Task 6: End-to-end

`e2e/records.spec.ts`; the estimate in `e2e/info.spec.ts`.

- [x] Commit

### Task 7: Prove it

Deliberate breaks; full suite; design record, PRODUCT, PLAN, CHANGELOG; push; Vektor test.

### Task 8: What the owner asked after their first check (2026-11-25)

The records on Progress beside each other; the stars in the middle of their rows; every dialog in the
middle of the screen, pushed up by the keyboard. `useSeenArea.ts` says on the open dialog what the
visual viewport shows (`--seen-top`, `--seen-height`); `dialog` in `app.css` places it from that and its
own height. `e2e/dialogs.spec.ts`. After the third check: one row of three, centred; a field in a dialog
gets focus without iOS moving the screen (`still-focus.ts`).

- [x] Failing tests → implement → pass → commit
