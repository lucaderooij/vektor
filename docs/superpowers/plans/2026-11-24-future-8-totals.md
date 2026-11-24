# Future 8 — Progress tab: totals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this
> plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Progress tab with total time, completed workouts and completed volume, for all time, this
year or this month.

**Architecture:** One new read call returns a short row per completed workout. The device lays its
unsynced changes over the rows (`overlayTotals`) and a pure module (`progress/totals.ts`) adds them
up. No migration, no new kind of change.

**Tech Stack:** Drizzle + PGlite, Hono, Zod, React 19, TanStack Query/Router, i18next, Vitest,
Playwright + axe.

**Spec:** [docs/superpowers/specs/2026-11-24-future-8-totals-design.md](../specs/2026-11-24-future-8-totals-design.md)

## Global Constraints

- No new dependency, no migration.
- Every user-facing string in `en.json` and `nl.json`. Touch targets ≥ 44 px, WCAG 2.2 AA in both
  themes, fits 320 px.
- Nothing orange on this screen (no primary action, progress or tick).
- Weights in kg, shown in the chosen unit.

## Review Focus

1. A workout finished, edited or deleted with the server unreachable → the totals follow at once,
   survive a reload, and count it once after the sync (Task 2, Task 5).
2. A deleted workout whose detail is gone from the device, with stale rows → doesn't count (Task 2).
3. New Year, the last day of a month and a workout logged in another timezone → the period its own
   date is in (Task 3).
4. A workout of bodyweight sets only, or with no exercises left → counted, volume 0, not dropped by
   the join (Task 1).
5. Opened at Home only, then offline → Progress has its totals (Task 5).

---

### Task 1: API

**Files:** Modify `src/shared/workouts.ts`, `src/server/features/workouts/{history,routes}.ts`,
`history.test.ts`. Create `src/shared/volume.ts` + `volume.test.ts`; use it in
`src/client/features/home/week.ts`.

**Produces:** `volumeLoad(sets: { weightKg: number; reps: number }[]): number`;
`workoutTotalsSchema` (`id`, `startedAt`, `endedAt`, `timezone`, `volumeKg`), `type WorkoutTotals`,
`totalsListSchema = z.object({ workouts: z.array(workoutTotalsSchema) })`;
`listWorkoutTotals(db, userId): Promise<WorkoutTotals[]>` (oldest first: `startedAt`, `id`);
`GET /api/workouts/totals`.

- [ ] `volumeLoad` tests: none → 0; 2 × (80 × 8) → 1280; bodyweight 0 × 10 → 0; 82.5 × 5 → 412.5.
- [ ] Service tests: two completed workouts oldest first with their volume over all exercises
  (4-decimal weights: 20.4117 × 10 → 204.117); bodyweight only → 0; no exercises left → still there
  with 0; one in progress and another user's are left out; none → `[]`.
- [ ] Route test: 200 parses with `totalsListSchema`.
- [ ] Fail → implement (left joins, group by workout) →
  `npx vitest run src/server/features/workouts src/shared src/client/features/home` → commit.

### Task 2: On the device

**Files:** Modify `src/client/sync/overlay.ts`, `src/client/features/workouts/{api,useOfflineData}.ts`.
Create `src/client/sync/overlay-totals.test.ts`.

**Produces:** `totalsOf(w: WorkoutDetail): WorkoutTotals`;
`overlayTotals(base: WorkoutTotals[] | undefined, ops: Op[], workoutFor): WorkoutTotals[] | undefined`;
`workoutTotalsQuery` (key `['workouts', 'totals']`);
`useWorkoutTotals(): { data: WorkoutTotals[] | undefined; isError: boolean }`.

- [ ] Overlay tests: no ops → the same array; base undefined → undefined, also with a workout finished
  here; finished here → added in order; a set edited, added and deleted → counted once with the new
  volume; in progress → never counted; deleted → gone, also when `workoutFor` doesn't know it; a
  synced op already in base → not doubled; a rejected delete → still counted; a changed workout that
  isn't known here → the server's row.
- [ ] Fail → implement → pass → commit.

### Task 3: The totals

**Files:** Create `src/client/features/progress/totals.ts` + `totals.test.ts`. Move `formatVolume`
from `home/format.ts` to `workouts/format.ts` with its test; add there `grouped(value)`,
`workoutMinutes(startedAt, endedAt)` (used by `workoutDuration`) and `workoutDay(workout)` (from
`week.ts`).

**Produces:**

```ts
type Period = 'all' | 'year' | 'month';
interface Totals { minutes: number; workouts: number; volumeKg: number }
totalsIn(period: Period, today: string, workouts: WorkoutTotals[]): Totals
firstDay(workouts: WorkoutTotals[]): string | null   // earliest own-timezone date
monthText(today: string, language: string): string   // "November 2026"
dateText(date: string, language: string): string     // "22 November 2025"
```

- [ ] Tests: none → zeros; minutes are rounded per workout (29.5 + 29.5 min → 60, as History shows
  30 + 30); an end before the start counts 0; month and year by the workout's own date
  (2026-10-31T23:30Z in Europe/Amsterdam is 1 November; 2025-12-31T23:30Z in Asia/Tokyo is 2026);
  same month of another year isn't this month; an unknown timezone counts as UTC; volume adds up.
- [ ] Tests, text: month "November 2026" / "november 2026", first day "22 November 2025" /
  "22 november 2025". `grouped(1204)` → "1 204" (no-break space), 999 → "999".
- [ ] Fail → implement → pass → commit.

### Task 4: Screen and tab

**Files:** Create `src/client/features/progress/ProgressScreen.tsx`, `src/client/routes/progress.tsx`,
`src/client/components/FigureRow.tsx` (from Home's `Row`),
`src/client/features/workouts/VolumeNote.tsx` (from `WeekTotals.tsx`). Modify `home/WeekTotals.tsx`,
`home/HomeScreen.tsx`, `shell/AppShell.tsx` (lucide `ChartNoAxesColumn` before Settings), `en.json`,
`nl.json`.

Copy (en): nav and title "Progress"; "Totals"; "All time", "Year", "Month"; "Since {{date}}"; "Time",
"Workouts", "Volume"; "No totals yet"; "Completed workouts add up here: their time, number and
volume."; "The totals couldn't be loaded."

- [ ] Build with the Impeccable skill and DESIGN.md; `npm test`, typecheck, lint pass; screenshots at
  320, 402 and desktop, both themes, both languages → commit.

### Task 5: End to end

**Files:** Create `e2e/progress.spec.ts`; modify `e2e/shell.spec.ts` (axe path), `home.spec.ts` (the
tab labels' test covers six).

Totals count every workout in the database, which the other tests fill: the tests read the server's
rows and delete their own workouts; the clock is in a month of its own (March 2027).

- [ ] All time, year and month: the figures are the server's rows added up; the tab is active.
- [ ] Server unreachable: opened at Home only, reload on Progress → totals there; a workout finished
  and one deleted offline count at once, after a reload, and once after the sync.
- [ ] In progress doesn't count. Empty state (rows answered as none). lb; Dutch.
- [ ] axe in both themes; no sideways scroll at 320 px in Dutch; six labels apart at 320, 360, 402.
- [ ] `npm run build && npx playwright test` (all) → commit.

### Task 6: Record

- [ ] DESIGN map + `.impeccable/design-full.md` (Progress screen, navigation), PRODUCT.md, the design
  document's API and screens, PLAN.md (item 8's "Done when", owner check open), CHANGELOG.md. Full
  local tests; self-review of the diff.
