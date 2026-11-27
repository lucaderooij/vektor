# Future 11b-1 — Exercise load Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended)
> or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax
> for tracking.

**Goal:** Let the user mark an exercise as Bodyweight with their own share (1–100 %), edited in the body
profile and in the exercise, and make the records' estimated 1RM use share × bodyweight + added weight.

**Architecture:** The user's load per exercise is a row of its own (`exercise_loads`, user + exercise),
like favourites: carried in the exercise list as `load`, changed by one idempotent `PUT
/api/exercises/:id/load` and one outbox op `setLoad`, applied by the offline overlay. Pure domain logic
(study table, calculated and measured shares, the workout's weigh-in, the load of a set) lives in
`src/shared/load.ts`, so 11b-2's charts reuse it. One `ShareDialog` serves both screens.

**Tech Stack:** Zod 4, Drizzle (PostgreSQL 18, PGlite in tests), Hono, React 19, TanStack Router + Query,
Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-27-future-11b1-exercise-load-design.md`

## Global Constraints

- Load: `weights` (the default; no row) or `bodyweight` with `sharePct` a whole number 1–100.
- Load of a set = sharePct ÷ 100 × weigh-in kg + added kg; Weights: added kg.
- The workout's weigh-in: the weight entry closest to `workoutDay(workout)`, at most 30 days before or
  after; on a tie the earlier one (my call). None: no 1RM from that workout's sets of the exercise.
- Sets over 10 reps give no 1RM (`ESTIMATE_MAX_REPS`). Heaviest set, the bodyweight-reps record, volume
  and badges keep using the added weight.
- Study values (confirmed in Task 1): push-up regular 64, feet raised 30 cm 70, 60 cm 74, hands raised
  30 cm 55, 60 cm 41, knees 49 (Wurm et al. 2010, Ebben's group; Table 1); pull-up 100 (Sánchez-Moreno
  et al. 2017, pronated grip). Chin-ups and dips: none.
- Calculated = round(measured regular push-up share × variant ÷ 64), clamped 1–100.
- Measured = round(scale reading ÷ latest weigh-in × 100); refused outside 1–100. The reading in kg or
  lb by the setting, stored nowhere (only the share is).
- Origin shown everywhere a share is: study, calculated, measured, typed.
- Every string in `en.json` and `nl.json`; every source in the citation register with a `…Source` key.
- Touch targets ≥ 44 px, inputs ≥ 16 px, axe clean in both themes, 320 px wide, dialogs in the middle.

## Review Focus

- A `setLoad` queued offline for an exercise deleted on another device: rejected and reported, not
  re-created (engine test, Task 4).
- A device whose saved exercise list is from before 11b-1 (no `load`): every exercise reads as Weights
  (overlay test, Task 4).
- A Bodyweight exercise with a workout that has no weigh-in within 30 days: no 1RM from it; adding a
  weigh-in on a past date gives one (records test, Task 5; end-to-end, Task 7).
- Measuring with no weigh-in, or a reading above the weigh-in: the dialog says why and can't save
  (end-to-end, Task 6).
- Changing a share rewrites the 1RM of every past workout, and back to Weights restores today's
  behaviour; badges' numbers don't change (records and badges tests, Task 5).

---

### Task 1: Check the sources and register them

Before any figure is shown (the owner's rule). This decides which study rows exist.

**Files:** `src/shared/citations.ts`, `docs/citations-review.md` (a section for these four).

- [ ] Read the full text of Ebben et al. 2011 (J Strength Cond Res 25(10):2891–2894), Sánchez-Moreno et al.
      2017 (Int J Sports Physiol Perform 12(10):1378–1384), Helms et al. 2014 (J Int Soc Sports Nutr
      11:20) and Iraki et al. 2019 (Sports 7(7):154). Confirm every figure in Global Constraints and the
      0.5–1 % and 0.25–0.5 % a week. Check each DOI in Crossref for retractions and corrections.
- [ ] If a paper's full text can't be read: stop and ask the owner (they may have access); its figures
      are not offered until confirmed.
- [ ] Add the four entries (`ebben-2011`, `sanchez-moreno-2017`, `helms-2014`, `iraki-2019`) with
      `supports`, `usedIn` and a check dated the day of reading. Remove from Global Constraints any figure
      that wasn't confirmed, and say so in the review section.
- [ ] The register test refuses an entry no string shows, so add the source strings now, en and nl:
      `load.studySource` (Ebben 2011; Sánchez-Moreno 2017), `load.weighInSource` (Helms 2014; Iraki
      2019), and append Helms and Iraki to `records.oneRepMaxSource`. Tasks 5–6 show them.
- [ ] `npm test -- citations` passes. Commit.

### Task 2: The domain logic

**Files:** Create `src/shared/load.ts`, `src/shared/load.test.ts`.

**Produces:**
- `exerciseLoadSchema`: `{ kind: 'weights' } | { kind: 'bodyweight', sharePct: number /* int 1–100 */,
  origin: 'study' | 'calculated' | 'measured' | 'typed', studyRow: StudyRowId | null }`;
  `type ExerciseLoad`; `WEIGHTS: ExerciseLoad`.
- `type StudyRowId = 'pushUp' | 'pushUpFeet30' | 'pushUpFeet60' | 'pushUpHands30' | 'pushUpHands60' |
  'pushUpKnees' | 'pullUp'`; `STUDY_SHARES: Record<StudyRowId, { pct: number; citation: string }>`.
- `MAX_WEIGH_IN_DAYS = 30`; `weighInFor(entries: BodyEntry[], day: string): BodyEntry | null`.
- `calculatedShare(regularPct: number, row: StudyRowId): number | null` (null for non-push-up rows).
- `measuredShare(readingKg: number, weighInKg: number): number | null`.
- `setLoadKg(load: ExerciseLoad, addedKg: number, weighInKg: number | null): number | null`.
- `regularPushUpShare(loads: Iterable<ExerciseLoad>): number | null` — the share of a load with
  `studyRow: 'pushUp'` and `origin: 'measured'`.

- [ ] Tests: `weighInFor` picks the closest; 30 days before and after count, 31 don't; a tie picks the
      earlier; body fat entries are ignored. `calculatedShare(60, 'pushUpFeet30')` = 66, `(60,
      'pushUpKnees')` = 46, `(60, 'pullUp')` = null, clamps at 100. `measuredShare(48, 80)` = 60,
      `(0.4, 80)` = 1 (0.5 % rounds up), `(0.3, 80)` = null, `(80, 80)` = 100, `(81, 80)` = null.
      `setLoadKg(bodyweight 64 %, 0, 80)` = 51.2, `(…, 10, 80)` = 61.2, `(…, 10, null)` = null,
      `(WEIGHTS, 20, null)` = 20. Schema refuses 0, 101, 64.5 and a Weights load with a share.
- [ ] Watch them fail; implement; watch them pass. Commit.

### Task 3: The server

**Files:** `src/server/db/schema.ts` (`exerciseLoads`), `drizzle/0010_exercise-load.sql` (drizzle-kit),
`src/server/features/exercises/loads.ts` + `loads.test.ts`, `routes.ts`, `service.ts` (`listExercises`),
`routes.test.ts`; `src/shared/exercises.ts` (`exerciseSchema.load: exerciseLoadSchema.optional()`).

**Produces:** `PUT /api/exercises/:id/load` with an `ExerciseLoad` body → 204; Weights deletes the row.
`GET /api/exercises` gives every exercise a `load` (Weights without a row).

- [ ] Tests: put Bodyweight 64 % study pushUp → listed with it; put again (same or other) → replaced,
      idempotent; put Weights → row gone, listed as Weights; another user's or a missing exercise → 404;
      invalid body → 400; deleting the exercise deletes its load (cascade); schema check refuses
      share 0 and a Weights row.
- [ ] Table: `user_id`, `exercise_id` (both cascade), `share_pct smallint not null` (check 1–100),
      `origin text not null` (check), `study_row text` (nullable, check), timestamps; primary key (user,
      exercise). Only Bodyweight rows exist.
- [ ] Watch them fail; implement (`setLoad(db, userId, exerciseId, load)` uses `findOwned`, then upsert
      or delete); pass. Commit.

### Task 4: Offline: the op, the overlay, the hook

**Files:** `src/client/sync/ops.ts` (`setLoad`), `engine.ts` (sends `PUT /exercises/:id/load`),
`overlay.ts` (exercise list), their tests; `src/client/features/exercises/api.ts` (`useSetLoad()`).

**Produces:** op `{ type: 'setLoad', exerciseId, load: ExerciseLoad }`; `useSetLoad(): (change: {
exerciseId: string; load: ExerciseLoad }) => void` (queued); `loadOf(exercise: Exercise): ExerciseLoad`
(absent → `WEIGHTS`) in `src/shared/load.ts`.

- [ ] Tests: overlay applies the last `setLoad` per exercise over the server's list; a list without `load`
      reads as Weights through `loadOf`; the engine sends the PUT body; a 404 rejects the op and it is
      reported (not in `DELETES`); a rejected op leaves the server's value.
- [ ] Watch them fail; implement; pass. Commit.

### Task 5: Records use the load

**Files:** `src/client/features/records/records.ts`, `records.test.ts`, `api.ts` (`useRecords` also reads
the exercises and the body entries); `src/client/features/badges/badges.test.ts` (one guard test).

**Consumes:** `setLoadKg`, `weighInFor`, `loadOf`, `workoutDay`.

**Produces:** `recordsOf(rows, { loads: Map<string, ExerciseLoad>, weighIns: BodyEntry[] })`; for a
Bodyweight exercise `oneRepMax` gains `loadKg` and `weighIn: { measuredOn: string; kg: number }`.

- [ ] Tests: Weights exercises unchanged (existing tests pass with an empty context). A Bodyweight 100 %
      exercise: sets of 0 kg × 8 and 10 kg × 5 with an 80 kg weigh-in 10 days before → 1RM from the best
      load (90 × 5 vs 80 × 8, by Brzycki), with the weigh-in; the bodyweight-reps and heaviest records as
      before. No weigh-in within 30 days → that workout gives no 1RM; with one added 29 days later it
      does. Sets of 11 reps → none. Share 50 % halves the bodyweight part in every workout. Badges'
      numbers for the same rows don't change.
- [ ] Watch them fail; implement; pass. Update `records.oneRepMaxNote` (en, nl): bodyweight exercises
      count your share of the weigh-in closest to the workout, within 30 days, at most about 2–4 % off.
      Commit.

### Task 6: The share dialog

**Files:** Create `src/client/features/loads/ShareDialog.tsx`, `format.ts` + `format.test.ts`; strings
under `load.*` in `en.json`, `nl.json`.

**Consumes:** `useSetLoad`, `useBodyEntries`, `latestEntry`, `STUDY_SHARES`, `calculatedShare`,
`regularPushUpShare`, `measuredShare`, units from settings.

**Produces:** `ShareDialog({ exercise: Exercise | null, returnFocusRef, onClose })`;
`loadSummary(load, t): string` → "Weights" / "Bodyweight · 64 % · study".

- [ ] Unit test `loadSummary` for each origin, en and nl.
- [ ] End-to-end (`e2e/exercise-load.spec.ts`, three devices): choose Bodyweight → Study → "Feet raised
      30 cm" saves 70 % study; Measure with a 80 kg weigh-in and a 48 kg reading saves 60 % measured;
      Measure without a weigh-in says one is needed and can't save; a reading of 90 kg is refused;
      Calculated appears only after a regular push-up is measured; Type 1–100 only; back to Weights. The
      i shows the sources and says one share is for all workouts, a variant is its own exercise, and
      each workout uses the weigh-in closest to it within 30 days (with `load.weighInSource`).
      Saved offline, then synced.
- [ ] Dialog: Segmented Weights | Bodyweight; with Bodyweight a Segmented origin (Study, Calculated when
      available, Measure, Type) and its field; the resulting share in a fixed line. Watch tests fail;
      implement; pass. Commit.

### Task 7: The two places

**Files:** `src/client/features/body/BodyProfileSection.tsx` (row "Bodyweight exercises", value "3
exercises" or "None"), create `src/client/features/loads/BodyweightExercisesScreen.tsx`,
`src/client/routes/settings_.bodyweight-exercises.tsx`; `src/client/features/exercises/
EditExerciseDialog.tsx` (a Load row opening `ShareDialog`), `ExercisesScreen.tsx` (summary under a
Bodyweight exercise's name); strings.

- [ ] End-to-end: the body profile row opens the page; its add button (bottom bar, as on the Weight page)
      picks an exercise not yet Bodyweight and opens the dialog; the list shows "Push-up · 60 % ·
      measured" and opens the same dialog. The exercise's edit dialog shows the same summary and changes
      the same value (changed in one place, seen in the other). A Bodyweight exercise with a past
      workout and no weigh-in has no 1RM in Records until a weigh-in on a past date is added. Axe in both
      themes, Dutch, 320 px.
- [ ] Watch them fail; implement; pass. Commit.

### Task 8: Full verification and Vektor test

- [ ] `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run test:e2e`.
- [ ] `bash scripts/preview.sh`; send the owner the steps to check on the iPhone; wait for their check.
- [ ] Record the passed check in PLAN.md and CHANGELOG.md; Validate; pull request; merge; deploy.
