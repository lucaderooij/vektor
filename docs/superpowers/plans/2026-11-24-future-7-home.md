# Future 7 — Home tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this
> plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Home tab that shows the week, today and this week's totals, and starts today's workout.

**Architecture:** One new read call returns the last days' completed workouts whole. The device lays
its unsynced changes over them and one pure module (`home/week.ts`) derives everything the screen
shows from workouts, routines, last times and today. No migration, no new kind of change.

**Tech Stack:** Drizzle + PGlite, Hono, Zod, React 19, TanStack Query/Router, i18next, Vitest,
Playwright + axe.

**Spec:** [docs/superpowers/specs/2026-11-24-future-7-home-design.md](../specs/2026-11-24-future-7-home-design.md)

## Global Constraints

- No new dependency, no migration.
- Every user-facing string in `en.json` and `nl.json`. Touch targets ≥ 44 px, WCAG 2.2 AA in both
  themes, fits 320 px.
- One primary (orange) action per screen; orange else only for ticks and progress (DESIGN.md).
- Weights in kg, shown in the chosen unit.

## Review Focus

1. A workout finished, edited or deleted with the server unreachable → day, today and totals follow
   at once and stay right after the sync (Task 2 overlay tests, Task 5 e2e).
2. Midnight or Sunday → Monday while the app is open or resumed → the week moves on without a reload
   (`useToday`; Task 3 tests on week boundaries, also over a year's end and a DST change).
3. A workout logged in another timezone → it is on the day History shows (Task 3).
4. Planned weights left open, with and without a last time → counted or named as not counted, never
   silently dropped (Task 3).
5. The app opened at Home only, then offline → routines, exercises, last times and History are on
   the device (Task 5 e2e).

---

### Task 1: API

**Files:** Modify `src/shared/workouts.ts`, `src/server/features/workouts/{service,routes}.ts`,
`routes.test.ts`, `service.test.ts`.

**Produces:** `recentWorkoutsSchema = z.object({ workouts: z.array(workoutDetailSchema) })`;
`listCompletedSince(db, userId, from: Date): Promise<WorkoutDetail[]>` (oldest first: `startedAt`,
`id`); `GET /api/workouts/recent?from=<ISO datetime with offset>`. `detail(db, row)` becomes
`details(db, rows)` so a list takes three queries, not three per workout.

- [ ] Service tests: only completed ones started at or after `from` (equal counts), oldest first,
  with their own exercises, sets and planned sets; another user's are left out; none → `[]`.
- [ ] Route tests: 200 parses with `recentWorkoutsSchema`; no `from` and `from=monday` → 400
  `invalid_input`.
- [ ] Fail → implement → `npx vitest run src/server/features/workouts` → commit.

### Task 2: On the device

**Files:** Modify `src/client/sync/overlay.ts` + `overlay.test.ts`,
`src/client/features/workouts/api.ts`; create `src/client/features/workouts/useOfflineData.ts`.

**Produces:**
- `overlayRecent(base: WorkoutDetail[] | undefined, ops: Op[], workoutFor: (id: string) => WorkoutDetail | null | undefined): WorkoutDetail[] | undefined`,
  completed only, oldest first;
- `recentWorkoutsQuery` (key `['workouts', 'recent']`, `from` = now − 9 days, computed per fetch);
- `useRecentWorkouts(): { data: WorkoutDetail[] | undefined; isError: boolean }`;
- `useOfflineData(): void`: exercises, last times, routines and History, loaded by Home and Workouts.

- [ ] Overlay tests: no ops → the same array; finished offline → added in order; an edited set →
  counted once with the new value; deleted → gone; a synced op already in base → not doubled;
  rejected op ignored; base undefined and nothing touched → undefined.
- [ ] Fail → implement → pass → commit.

### Task 3: The week

**Files:** Create `src/client/features/home/week.ts` + `week.test.ts`, `format.ts` + `format.test.ts`.

**Produces:**

```ts
interface Session { routine: Routine; workout: WorkoutDetail | null }
interface Day { date: string; sessions: Session[]; others: WorkoutDetail[] }
weekOf(today: string): string[]                       // Monday … Sunday
homeWeek(today: string, routines: Routine[], workouts: WorkoutDetail[]): Day[]
completedOn(day: Day): WorkoutDetail[]                // sessions' and others, by start
totals(days: Day[], lastTimes: LastTime[]): {
  workouts: { done: number; planned: number };
  volumeKg: { done: number; planned: number };
  uncounted: number;                                  // planned sets without a known weight
}
nextSession(today: string, routines: Routine[]): { routine: Routine; date: string } | null
startChoices(today: Day, routines: Routine[]): { planned: Routine[]; others: Routine[] }
formatVolume(kg: number, unit: WeightUnit): string    // "12 600" with U+202F
```

- [ ] Tests, week: Tuesday 2026-11-24 → 23…29; a Sunday belongs to the week before; 2026-12-31 spans
  the year; 2026-03-29 (DST).
- [ ] Tests, days: weekdays and interval routines; one without exercises is no session; done only by
  a workout from that routine on that day; two from it → the first is the session's, the second an
  other; a deleted routine's workout (`routine.id` null) is an other; day by the workout's own zone
  (2026-11-24T23:30Z in Asia/Tokyo is the 25th; an unknown zone counts as UTC).
- [ ] Tests, totals: free-form counts; volume 2 × (80 × 8) = 1280; bodyweight 0; planned from the
  routine (open); planned from the workout's own plan (done) after the routine changed; open weights:
  last time's same set, its last one when fewer, lifted weight in a done session, unknown →
  `uncounted`; done volume with no plan at all.
- [ ] Tests, rest: `nextSession` skips today and empty routines, earliest day, then name;
  `startChoices` puts today's open ones under planned and everything startable else under others.
- [ ] `formatVolume`: 0, 999, 12600 kg, 100 kg in lb → 220.
- [ ] Fail → implement → pass → commit.

### Task 4: Screen

**Files:** Create `src/client/features/home/{HomeScreen,WeekDays,Today,WeekTotals,QuickStart}.tsx`,
`src/client/features/workouts/{useStart.ts,ResumeWorkout.tsx,StartDialog.tsx}`; modify
`routes/index.tsx` (renders Home), `routes/__root.tsx` (link to `/`), `shell/AppShell.tsx` (first tab
`/`, lucide `House`), `workouts/{StartOrResume,HistoryList,WorkoutsScreen}.tsx`, `workouts/format.ts`
(`workoutSummaryText(summary, t, language)`), `components/ListRow.tsx` (export `DoneTick`),
`en.json`, `nl.json`; delete `StartRoutineDialog.tsx` (becomes `StartDialog`).

**Interfaces:** `useStart(): { inProgress: WorkoutDetail | null; busy: boolean; isPending; error; start(routine: Routine | null): void }`
(navigates to `/workout`). `StartDialog({ title, choices: { key, name, about, start }[], isPending, error, returnFocusRef, onClose })`.

Copy (en): Home, Today, This week, "Nothing planned today.", "Next: {{name}}, {{day}}", Start
("Start {{name}}" spoken), "In progress", "Free-form workout", "Add exercises as you go.", Workouts,
"Volume", "Volume is weight × reps, added up over all sets; bodyweight counts as 0.",
"McBride et al. (2009), J Strength Cond Res 23(1):106–110.", "Not counted: {{count}} planned set(s)
without a weight.", "This week couldn't be loaded."

- [ ] Build with the Impeccable skill and DESIGN.md; `npm test`, typecheck, lint pass; screenshots at
  320, 402 and desktop, both themes, both languages → commit.

### Task 5: End to end

**Files:** Create `e2e/home.spec.ts`; modify `e2e/{shell,standalone}.spec.ts` (start page, axe path).

The browser clock is set to Wednesday 2026-03-11 12:00 in Europe/Amsterdam (`page.clock.install`), so
the day of the run doesn't matter; workouts are made through the API in that week and deleted after.

- [ ] Opens on Home, first tab active; week, today's day (`aria-current="date"`).
- [ ] Planned session: marked, started from its row in one tap, finished → tick, row links to the
  workout, totals; server has the routine.
- [ ] Start workout → dialog order planned, free-form, others; free-form starts; Escape returns focus.
- [ ] No routines → free-form at once. In progress → Resume, no Start in rows.
- [ ] Server unreachable: opened at Home, reload, start and finish → counted; synced afterwards, once.
- [ ] Open weights counted / named; lb; Dutch.
- [ ] axe in both themes; no sideways scroll at 320 px in Dutch; five tabs' labels fit.
- [ ] `npm run build && npx playwright test` (all) → commit.

### Task 6: Record

- [ ] DESIGN map + `.impeccable/design-full.md` (Home screen, navigation), PRODUCT.md, PLAN.md
  (item 7's "Done when", owner check open), CHANGELOG.md. Full local tests; self-review of the diff.
- [ ] `bash scripts/preview.sh`; send the owner the steps to check. **Stop there** (CLAUDE.md:
  Vektor test first).
