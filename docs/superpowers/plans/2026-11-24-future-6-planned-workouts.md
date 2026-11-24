# Future 6 — Planned workouts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this
> plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Start a workout from a routine and log it against its planned sets, also offline.

**Architecture:** The plan is copied into the workout at the start: two columns on `workouts` and a
`planned_sets` table. The existing start and add-exercise calls and ops carry it as optional
fields. The session screen derives progress, prefill and the open exercise from one pure module.

**Tech Stack:** Drizzle + PGlite, Hono, Zod, React 19, TanStack Query/Router, i18next, Vitest,
Playwright + axe.

**Spec:** [docs/superpowers/specs/2026-11-24-future-6-planned-workouts-design.md](../specs/2026-11-24-future-6-planned-workouts-design.md)

## Global Constraints

- No new dependency. The migration only adds.
- Every user-facing string in `en.json` and `nl.json`. Touch targets ≥ 44 px, WCAG 2.2 AA in both
  themes.
- New fields are optional on read: absent means no plan (old caches, old outboxes, a rolled-back
  server).
- IDs are client UUIDs; creates are idempotent; every user-owned row has `user_id`.

## Review Focus

1. The routine is deleted on another device before an offline start syncs → the workout and its
   exercises are saved, nothing is reported refused (Task 2 service test, Task 6 e2e).
2. A workout already in progress elsewhere when a planned start syncs → the planned exercises and
   sets land in that one (Task 3 engine test).
3. Two quick taps on the last "Log set" → one set too many at worst never: the second tap must not
   log into another exercise (Task 6 e2e: the open exercise stays).
4. A logged set deleted again → progress, Now and Next go back (Task 4 unit, Task 6 e2e).
5. A cached workout or an op from before this version (no `plannedSets`, no `routine`) → shown and
   synced as free-form (Task 3 overlay and ops tests).

---

### Task 1: Shared schemas

**Files:** Create `src/shared/set-values.ts`, `src/shared/workouts.test.ts`; modify
`src/shared/workouts.ts`, `src/shared/routines.ts`, `src/client/sync/ops.ts` (import).

**Produces:** `set-values.ts` holds `weightKgSchema`, `repsSchema`, `rirSchema` (moved from
`workouts.ts`, so `workouts.ts` can import `routines.ts`). `startWorkoutSchema.routine?: { id, name }`;
`addWorkoutExerciseSchema.plannedSets?`; `workoutRoutineSchema { id: uuid|null, name }` (type
`WorkoutRoutine`); `workoutDetailSchema.routine?: WorkoutRoutine | null`;
`workoutExerciseSchema.plannedSets?: PlannedSet[]`; `workoutSummarySchema.routineName?: string | null`.

- [ ] Tests: start without `routine` ok, with one trims the name, refuses an empty name; add exercise
  refuses `plannedSets: []`, 31 sets and duplicate ids; a detail without the new fields parses.
- [ ] Fail → implement → `npx vitest run src/shared`, typecheck → commit.

### Task 2: Database and API

**Files:** Modify `src/server/db/schema.ts`, `schema.test.ts`, `src/server/db/values.ts`,
`src/server/features/workouts/{service,history,routes}.ts` and tests,
`src/server/features/routines/service.ts` (shared row mapping), `docker/backup/verify.sh`; generate
`drizzle/0005_planned-workouts.sql` (FK edited to `ON DELETE SET NULL ("routine_id")`).

**Produces:** table `plannedSets`; `plannedSetValues(set)`, `toPlannedSet(row)` in
`src/server/db/values.ts`; `startWorkout` input `routine?`; `addWorkoutExercise` input `plannedSets?`.

- [ ] Schema tests: a routine id without a name refused; another user's routine refused; deleting the
  routine keeps the workout, its `user_id` and name, and clears the id; planned reps 0 refused;
  planned sets go with their workout exercise.
- [ ] Service tests: start with a routine returns `{ id, name }`; unknown and another user's routine
  → `{ id: null, name }`; deleted later → id null; without one → null; add with planned sets
  round-trips (20.4117 kg, RIR 2, nulls) in order; a retry adds none; a planned set id in use →
  `id_conflict` and no exercise added; last times ignore planned sets; history carries
  `routineName` and counts only exercises with sets.
- [ ] Route tests: both fields accepted (201) and returned; `plannedSets: []` → 400.
- [ ] Fail → implement; `npm run db:generate -- --name planned-workouts` → pass; `verify.sh` lists
  `planned_sets` → commit.

### Task 3: Sync

**Files:** Modify `src/client/sync/{ops,engine,overlay}.ts` and tests.

- [ ] Engine: the two requests carry the fields when present and leave them out otherwise; a planned
  start on `workout_in_progress` sends the planned exercises to the active workout.
- [ ] Outbox: `replaceExerciseId` keeps `plannedSets`.
- [ ] Overlay: start sets `routine`; add sets `plannedSets`; ops without them as before; `summarize`
  gives `routineName` and counts exercises with sets; an op without the new fields parses.
- [ ] Fail → implement → pass → commit.

### Task 4: Plan logic

**Files:** Create `src/client/features/workouts/session.ts` + `session.test.ts`; modify `draft.ts` +
test (absorbed: `startingDraft` becomes `nextSet`), `format.ts` + test.

**Produces:**
- `plannedSets(e): PlannedSet[]`; `isPlanned(e)`; `isComplete(e)` (planned and logged ≥ planned);
  `isTicked(e)` (complete, or unplanned with sets);
- `upcomingSets(e, lastTime): PlanDraft[]` (the remaining planned sets, resolved; weight null only
  when unknown); `nextSet(e, lastTime): SetInput`;
- `progress(exercises): { id, done, total }[]` (planned only, done capped);
- `defaultOpen(exercises)`, `nextExercise(exercises, afterId)`: `WorkoutExercise | null`;
- `startOps(routine, now, timezone): { ops: OpBody[]; result: string }`;
- `startable(routines, today): { routine, today: boolean }[]` in `src/client/features/routines/startable.ts`.
- `plannedSummary(sets, display, t): string`.

- [ ] Tests for prefill: plan full → plan; open weight with last time 60/70/80 → 60 then 70 after
  logging 60, but 62.5 after logging 62.5; fewer last sets → the last one; no last time → 0 kg in
  `nextSet`, null in `upcomingSets`, and copies today's weight from the second set; a planned warm-up
  before open sets isn't copied; open effort cleared today stays cleared; planned effort wins; beyond
  the plan copies the previous set; no plan = the old `startingDraft` cases.
- [ ] Tests for the rest: progress caps and leaves unplanned out; deleting a set makes it incomplete
  again; default open in planned, free-form, mixed and all complete; next wraps and skips complete
  and unplanned; `startOps` order, new set ids, values kept, no exercise ids shared; `startable`
  leaves empty ones out and puts today's first.
- [ ] Fail → implement → pass → commit.

### Task 5: Screens

**Files:** Create `workouts/ProgressBar.tsx`, `workouts/StartRoutineDialog.tsx`,
`workouts/StartOrResume.tsx`; modify `workouts/{api.ts,ActiveWorkoutScreen,OpenExercise,
WorkoutsScreen,WorkoutDetailScreen,AddSetDialog,HistoryList}.tsx`, `routines/{PlannedCell,
RoutineScreen}.tsx`, `routes/design.tsx` if it shows cells, `en.json`, `nl.json`.

- [ ] Build per spec; `PlannedCell` without `onEdit` is not a button; DESIGN.md rules (one orange
  action; dashed Mist cells; progress: 3 px, Hairline track, 2 px gaps, orange fill, `role="progressbar"`).
- [ ] lint, typecheck, unit → look at it in the preview at phone and desktop width, both themes →
  commit.

### Task 6: End-to-end

**Files:** Create `e2e/planned.spec.ts`.

- [ ] Start from the routine screen: title, rows, progress, cells, prefill (plan, last time, carry-on),
  log as planned in one tap, complete → Next → focus, extra set, tick, all done → Finish; on the
  server with plan and routine; history row and detail show the name and counts.
- [ ] Start from Workouts: today's first; resume shown on the routine screen while in progress.
- [ ] Delete a set: progress and Now come back. Last Log set tapped twice: the open exercise stays.
- [ ] The routine edited and deleted meanwhile: the workout keeps its plan.
- [ ] Offline (server unreachable): start, log, reopen the app, sync; with the routine deleted on
  another device meanwhile, nothing is refused.
- [ ] Pounds, RPE, Dutch; axe in both themes; 44 px targets; no sideways scroll at 320 px.
- [ ] `npm run build && npm run test:e2e` → pass → commit.

### Task 7: Records

- [ ] Main spec, PRODUCT.md, design record (full + map), PLAN, CHANGELOG; validate on the runner;
  self-review; PR; squash-merge; deploy; report.
