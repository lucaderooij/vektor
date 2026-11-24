# Future 5 — Routine builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this
> plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Routines tab where routines (exercises with planned sets, optionally recurring) are
created, customised and managed, also offline.

**Architecture:** Three additive tables behind `/api/routines`; one list query holding every
routine, overlaid with seven new outbox ops; a pure schedule module shared by both sides. The
screens reuse the workout's picker, reorder dialog and steppers, made generic.

**Tech Stack:** Drizzle + PGlite, Hono, Zod, React 19, TanStack Query/Router, i18next, Vitest,
Playwright + axe.

**Spec:** [docs/superpowers/specs/2026-11-24-future-5-routines-design.md](../specs/2026-11-24-future-5-routines-design.md)

## Global Constraints

- No new dependency. The migration only adds tables.
- Every user-facing string in `en.json` and `nl.json`. Touch targets ≥ 44 px, inputs ≥ 16 px,
  WCAG 2.2 AA in both themes.
- Names: trimmed, 1–80 characters, not unique. Planned sets: 1–30 per exercise, reps 1–999,
  weight null or 0–999.75 kg, RIR null or 0–9 in halves. Interval 1–365 days. ISO weekdays 1–7.
- Every user-owned row has `user_id`; IDs are client UUIDs; creates are idempotent.

## Review Focus

1. Two quick taps on "Add set" → two sets more, never one lost (Task 6 e2e).
2. A routine deleted on another device while this one edited it offline → the edit is reported as
   refused; the routine is not half re-created (Task 2 routes test: PATCH and POST exercise → 404).
3. An exercise created offline inside a routine whose name exists on the server → the routine uses
   the server's exercise (Task 3 outbox test).
4. A schedule across daylight saving or year end → right calendar day (Task 1).
5. Deleting an exercise that is only in a routine → refused with a reason, not a 500
   (Task 2; PostgreSQL 18 reports `restrict` as 23001, not 23503).

---

### Task 1: Shared schedule and routine schemas

**Files:** Create `src/shared/schedule.ts`, `schedule.test.ts`, `routines.ts`, `routines.test.ts`.

**Produces:**
- `scheduleSchema`, `type Schedule = { kind: 'none' } | { kind: 'weekdays'; days: number[] } |
  { kind: 'interval'; everyDays: number; startDate: string }`; `NO_SCHEDULE`;
  `localDateIn(at: Date, timezone: string): string`; `isoWeekday(date: string): number`;
  `addDays(date: string, n: number): string`; `occursOn(s: Schedule, date: string): boolean`;
  `nextOccurrence(s: Schedule, from: string): string | null`.
- `plannedSetsSchema`, `createRoutineSchema { id, name }`, `updateRoutineSchema { name?, schedule? }`
  (strict, not empty), `addRoutineExerciseSchema { id, exerciseId, sets }`,
  `updateRoutineExerciseSchema { sets }`, `routineSchema`, `routineListSchema { routines }`;
  types `PlannedSet { id, weightKg: number|null, reps, rir: number|null }`, `RoutineExercise`,
  `Routine`, `RoutinePatch`.

- [ ] Schedule tests: `localDateIn('2026-11-24T23:30:00Z', 'Europe/Amsterdam')` → `2026-11-25`,
  `America/New_York` → `2026-11-24`; `isoWeekday('2026-11-24')` → 2, `'2026-11-29'` → 7; `addDays`
  over `2026-12-31`, `2028-02-28` (leap) and `2026-03-28..30` (DST); weekdays `[1,4]`:
  `nextOccurrence` from Tue 24 Nov → Thu 26, from Thu → same day, from Fri → Mon 30; interval 3 from
  `2026-11-24`: occurs 24 and 27, not 25, not 21 (before start); next from 25 → 27, from
  `2026-11-01` → 24; across DST (start `2026-03-27`, every 2, from `2026-03-30` → 31); none → null.
  Schema: refuses `days` `[]`, `[0]`, `[8]`, `[1,1]`; sorts days; refuses everyDays 0, 366, 1.5,
  `2026-02-30`, a start before 2000 or after 2100; extra keys.
- [ ] Routine schema tests: refuses 0 and 31 sets, duplicate set ids, reps 0, rir 0.25, weight −1;
  accepts weight and rir null; `updateRoutineSchema` refuses `{}` and unknown keys; trims the name.
- [ ] Run `npx vitest run src/shared` → fail → implement (dates as UTC day numbers) → pass → commit.

### Task 2: Database and API

**Files:** Modify `src/server/db/schema.ts`, `schema.test.ts`, `src/server/app.ts`,
`src/server/problem.ts`, `src/server/features/exercises/service.ts` + test,
`docker/backup/verify.sh`; generate `drizzle/0004_routines.sql`; create
`src/server/features/routines/{service,routes}.ts` and tests.

**Produces:** `listRoutines`, `createRoutine`, `updateRoutine`, `deleteRoutine`,
`addRoutineExercise`, `setPlannedSets`, `removeRoutineExercise`, `orderRoutineExercises`, each
`(db, userId, …)`; `routineRoutes(db)`; tables `routines`, `routineExercises`, `routineSets`.

- [ ] Schema tests: the kind check refuses weekdays without days, an empty or out-of-range days
  array, interval without start, none with days; reps 0 refused; a routine exercise of another
  user's routine refused; deleting a routine cascades.
- [ ] Service tests: create (idempotent, other user's id → `id_conflict`); list in name order with
  exercises and sets in order and weights/RIR round-tripped (`45 lb` = 20.4117 kg, RIR 2, null);
  other users' routines left out; patch name only keeps the schedule and the other way; each
  schedule kind round-trips and switching clears the old fields; add exercise (idempotent, position
  after the last, another user's exercise → 404); planned sets replaced as a whole, keeping ids;
  order by `applyOrder`; remove; delete leaves workouts alone; a set id used elsewhere →
  `id_conflict` and nothing changed.
- [ ] Route tests: statuses 201/200/204; invalid input → 400; PATCH, DELETE and POST exercise on a
  deleted routine → 404; answers match the shared schemas.
- [ ] Exercise tests: an exercise in a routine → `exercise_in_use`; `pgErrorCode` 23001 counts as a
  foreign key violation.
- [ ] Fail → implement; `npm run db:generate -- --name routines` → pass → `verify.sh` lists the
  three tables → commit.

### Task 3: Sync

**Files:** Modify `src/client/sync/ops.ts`, `engine.ts`, `outbox.ts`, `overlay.ts`, `index.ts` and
tests.

**Produces:** ops `createRoutine { routineId, name }`, `updateRoutine { routineId, patch }`,
`deleteRoutine { routineId }`, `addRoutineExercise { routineId, routineExerciseId, exerciseId, name,
sets }`, `setPlannedSets { routineId, routineExerciseId, sets }`, `removeRoutineExercise
{ routineId, routineExerciseId }`, `orderRoutineExercises { routineId, routineExerciseIds }`;
`overlayRoutines(base: Routine[] | undefined, ops: Op[]): Routine[] | undefined`.

- [ ] Engine: each op → its request; 404 on `deleteRoutine`/`removeRoutineExercise` counts as done.
- [ ] Outbox: `replaceExerciseId` also rewrites `addRoutineExercise`.
- [ ] Overlay: each op; every op applied twice equals once; a create already in the base isn't
  doubled; rejected ops ignored; sorted by name; base undefined without a create → undefined, with
  one → that routine; a deleted routine stays gone when later ops follow; the base isn't changed;
  no routine ops → same object.
- [ ] Fail → implement; `SYNCED_KEYS` gets `routines` → pass → commit.

### Task 4: Make the shared dialogs generic

**Files:** Create `src/client/features/exercises/ExercisePickerDialog.tsx`,
`src/client/components/ReorderDialog.tsx`, `src/client/features/exercises/choose.ts` + test;
modify `workouts/AddExerciseDialog.tsx`, `workouts/api.ts`, both workout screens, `SetFields.tsx`.

**Produces:** `chooseExercise(list: Exercise[] | undefined, choice: ExerciseChoice):
{ chosen: { id, name }; ops: OpBody[] }` with `type ExerciseChoice = { id, name } | { newName }`;
`ExercisePickerDialog({ open, isPending, error, onChoose, onClose, returnFocusRef })`;
`ReorderDialog({ items: { id, name }[], isPending, error, onSave(ids), onClose, returnFocusRef })`;
`SetFields` prop `plan?: { startWeightKg: number }` (weight may be empty, reps ≥ 1).

- [ ] `choose.test.ts`: an existing exercise → no ops; a new name → a `createExercise` op; a new name
  that exists (other case, spaces) → the existing one, no ops.
- [ ] Refactor; unit tests, `npm run typecheck`, `npm run lint` and e2e `session`, `workout`,
  `history` stay green → commit.

### Task 5: Screens

**Files:** Create in `src/client/features/routines/`: `api.ts`, `plan.ts` + test, `format.ts` + test,
`useToday.ts`, `RoutinesScreen.tsx`, `RoutineScreen.tsx`, `PlannedCell.tsx`,
`PlannedSetDialog.tsx`, `ScheduleDialog.tsx`, `RenameRoutineDialog.tsx`; routes
`src/client/routes/routines.tsx`, `routines_.$routineId.tsx`; modify `AppShell.tsx`,
`WorkoutsScreen.tsx`, `exercises/api.ts` (rename invalidates `routines`), `en.json`, `nl.json`.

**Produces:** `newPlan(newId): PlannedSet[]` (3 × 8, open); `withSetAdded(sets, newId)`;
`allEqual(sets): boolean`; `withSetChanged(sets, id, values, all)`; `withSetRemoved(sets, id)`;
`scheduleText(schedule, t, language): string`; `dayText(date, today, t, language): string`.

- [ ] `plan.test.ts`: add copies the last set with a new id and keeps the rest; stops at 30; change one
  or all keeps ids; `allEqual` for one set, equal, differing; remove never empties.
- [ ] `format.test.ts` (with the real strings, English and Dutch): "Mon, Thu" / "ma, do"; all seven and
  interval 1 → "Every day"; interval 3 → "Every 3 days"; none → "Doesn't repeat"; today, tomorrow,
  "Thu 26 Nov", with the year when not this year.
- [ ] Build the screens as in the spec; DESIGN.md rules (no orange at rest on the routine screen;
  dashed hairline planned cells; letter column).
- [ ] lint, typecheck, unit tests → look at it in the preview at phone and desktop width in both
  themes → commit.

### Task 6: End-to-end

**Files:** Create `e2e/routines.spec.ts`.

- [ ] Build a routine: create, two exercises (one created inline), uniform change of all sets, a
  single set change, add set twice quickly, delete a set; on the server and after a reload.
- [ ] Schedule: every weekday → "Every day · next today"; every 3 days from tomorrow → "tomorrow";
  a weekday choice without days is refused in the dialog; back to not repeating.
- [ ] Reorder, rename, remove an exercise, delete the routine; a missing routine's message.
- [ ] Units and effort: pounds, RPE, Dutch.
- [ ] Offline (server unreachable): create and fill a routine, reopen the app, sync, on the server.
- [ ] An exercise in a routine can't be deleted, with the message.
- [ ] axe on both screens and the dialogs in both themes; 44 px targets; four tabs fit at 320 px
  without horizontal scroll, in Dutch too.
- [ ] `npm run build && npm run test:e2e` → pass → commit.

### Task 7: Records

- [ ] Main spec (data, API, screens), PRODUCT.md, design record (full + map), PLAN, CHANGELOG, README
  if it lists screens; `bash ci/validate.sh` via the workflow; self-review; PR; squash-merge; deploy.
