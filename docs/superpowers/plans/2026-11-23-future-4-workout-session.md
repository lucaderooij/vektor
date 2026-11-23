# Future 4 — Workout session Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this
> plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The open exercise shows last time and pre-fills from it; exercises can be reordered;
exercises and sets can be added to a finished workout. All offline too.

**Architecture:** One `last-times` query for every exercise, overlaid with the outbox; one
whole-order `PUT` behind an `orderExercises` op, with the ordering rule shared by server and
overlay. The session and detail screens share the new rows, dialogs and pre-fill rule.

**Tech Stack:** Drizzle + PGlite, Hono, Zod, React 19, TanStack Query, i18next, Vitest,
Playwright + axe.

**Spec:** [docs/superpowers/specs/2026-11-23-future-4-workout-session-design.md](../specs/2026-11-23-future-4-workout-session-design.md)

## Global Constraints

- No new dependency, no migration.
- Every user-facing string in `en.json` and `nl.json`. Touch targets ≥ 44 px, WCAG 2.2 AA.
- An order holds 1–200 unique UUIDs.
- Without last time a first set is 0 kg × 8, no effort.

## Review Focus

1. Last time arrives after the user started adjusting → the touched set keeps its values
   (Task 4, `OpenExercise`; e2e Task 6).
2. An order made here while another device added or removed an exercise → applied, never refused
   (Task 1 `applyOrder`, Task 2 service test).
3. The newest completed workout is deleted or edited on this device while offline → last time
   follows the device (Task 3).
4. Editing an old workout → never pre-filled from a newer one (Task 3 `lastTimeFor`).
5. The exercise is in the last workout but without sets → the workout before it counts (Task 2).

---

### Task 1: Shared rules and schemas

**Files:** Create `src/shared/order.ts`, `src/shared/order.test.ts`; modify
`src/shared/workouts.ts`.

**Produces:** `applyOrder<T extends { id: string }>(items: readonly T[], ids: readonly string[]): T[]`;
`moveItem<T>(items: readonly T[], from: number, to: number): T[]`; `orderExercisesSchema`
`{ ids: unique uuid[1..200] }`; `lastTimeSchema`, `lastTimesSchema` `{ lastTimes }`,
`type LastTime = { exerciseId, workoutId, startedAt, timezone, sets: SetInput[] }`.

- [ ] Tests, items as letters: `[a,b,c]` by `[c,a,b]` → `cab`; `[x,a,b]` by `[b,a]` → `xba`
  (unnamed keeps its place); `[a,b]` by `[z,b,a]` → `ba` (unknown ignored); by `[]` → `ab`;
  applying twice equals once; the input is not changed. `moveItem` up, down, out of range →
  unchanged copy. Schema refuses `[]`, a duplicate, a non-UUID.
- [ ] Fail → implement → pass → commit.

### Task 2: Server

**Files:** Create `src/server/features/workouts/last-times.ts`, `last-times.test.ts`; modify
`service.ts`, `service.test.ts`, `routes.ts`, `routes.test.ts` in the same folder.

**Produces:** `listLastTimes(db, userId): Promise<LastTime[]>`;
`orderWorkoutExercises(db, userId, workoutId, ids): Promise<WorkoutDetail>`;
`GET /api/workouts/last-times`, `PUT /api/workouts/:id/exercise-order`.

- [ ] `last-times.test.ts`: newest completed workout per exercise, with weight, reps, RIR in
  order; the workout in progress and other users are left out; an exercise without sets in the
  newest workout uses the one before; twice in one workout → sets joined in workout order; equal
  start times → highest id; no workouts → `[]`; the route answers the shared shape.
- [ ] `service.test.ts`: order by full list gives positions 0…n−1; partial and unknown ids follow
  `applyOrder`; another user's workout → 404 and unchanged; repeating is harmless; works on a
  finished workout; a finished workout accepts `addWorkoutExercise` and `addSet`.
- [ ] `routes.test.ts`: `PUT` 200 with the workout; duplicate ids → 400; unknown workout → 404.
- [ ] Fail → implement (`distinct on (exercise_id)` over completed workouts with sets; the order
  in one transaction, updating only changed rows) → pass → commit.

### Task 3: Sync

**Files:** Modify `src/client/api/request.ts` (PUT), `src/client/sync/ops.ts`, `engine.ts`,
`overlay.ts` and tests; `src/client/features/workouts/api.ts`.

**Produces:** op `orderExercises { workoutId, workoutExerciseIds }`;
`overlayLastTimes(base: LastTime[] | undefined, ops, workoutFor): LastTime[] | undefined`;
`lastTimeFor(lastTimes, exerciseId, workout: { id, startedAt }): LastTime | null`;
hooks `useLastTimes()`, `useOrderExercises()`; `lastTimesQuery`.

- [ ] `engine.test.ts`: op → `PUT /workouts/W/exercise-order { ids }`.
- [ ] `overlay.test.ts`: order applied with positions 0…n−1 and idempotent; an exercise added
  after the order op comes last. Last times: no ops → same object; base undefined and a workout
  finished here → its entry; finished here beats an older entry, not a newer one; deleted here →
  gone; a set edited here in the entry's workout → new numbers; a touched workout unknown here →
  base kept; in progress → ignored. `lastTimeFor`: found; null for the same workout and for an
  entry that started later.
- [ ] Fail → implement → pass → commit.

### Task 4: Last time on the open exercise

**Files:** Create `src/client/features/workouts/draft.ts` (+ test), `LastTimeLine.tsx`,
`useEffortLabel.ts`; modify `OpenExercise.tsx`, `ActiveWorkoutScreen.tsx`, `WorkoutsScreen.tsx`,
`en.json`, `nl.json`.

**Produces:** `startingDraft(sets: SetInput[], lastTime: LastTime | null): SetInput`.

- [ ] Tests: previous set wins; else last time's first set; else `{ 0, 8, null }`; only the three
  fields are copied.
- [ ] Fail → implement; `OpenExercise` keeps `edited ?? startingDraft(…)` → pass → commit.

### Task 5: Reordering, and adding to a finished workout

**Files:** Create `ActionRow.tsx`, `ReorderDialog.tsx`, `AddSetDialog.tsx`; modify
`ActiveWorkoutScreen.tsx`, `WorkoutDetailScreen.tsx`, `AddExerciseDialog.tsx` only if needed,
`en.json`, `nl.json`.

- [ ] Reorder dialog: rows with letter, name, up and down; `aria-disabled` at the ends; focus
  stays on the moved exercise's button; polite live region; Save queues one op, or none when
  unchanged. Detail screen: the rows, the "Add set" cell and dialog.
- [ ] `npm run lint && npm run typecheck && npm test` → commit.

### Task 6: End-to-end

**Files:** Create `e2e/session.spec.ts`.

- [ ] Last time: shown with date and effort, pre-fills, follows RPE and lb; a touched set keeps
  its value; offline after a workout finished offline. Reorder: saved on the server, after a
  reload, by keyboard, and with the server unreachable. Finished workout: add an exercise and two
  sets, on the server. axe in both themes on the open exercise and both dialogs.
- [ ] `npm run build && npm run test:e2e` → pass → commit.

### Task 7: Records

- [ ] Main spec (API, screens), design record (full + map), PLAN, CHANGELOG;
  `bash ci/validate.sh`; push; workflow run; PR; squash-merge; deploy from `main`.
