# Future 10 — Badges Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Badges with tiers on the Progress tab (the 3 most recent) and on a badges page (earned and
to earn, with progress), worked out on the device from the workouts' rows.

**Architecture:** A pure module turns the completed workouts' rows (oldest first, with `lifts`) into
badges and their tiers' dates; a hook lays it over `useWorkoutRows`, so offline changes count at once.
Two views: a section on Progress (a link, like the records) and a `/badges` route. No server change.

**Tech Stack:** React 19, TanStack Router (file routes) + Query, i18next, Tailwind 4, Vitest,
Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-11-26-future-10-badges-design.md`

## Global Constraints

- Every string in `en.json` and `nl.json` (checked by `i18n.test.ts`).
- Weights stored in kg, shown in the user's unit (`fromKg`, `formatWeight`, `formatVolume`).
- Touch targets ≥ 44 px; WCAG 2.2 AA in both themes (axe); fits 320 px; nothing orange.
- No new dependency, no server change, no migration.
- Dates via `shortDate` (a year only when it isn't this one).

## Review Focus

- A workout deleted or edited on the device (not synced) takes its tier away — badges are computed
  from `useWorkoutRows`, covered in the e2e offline test.
- Rows from before Future 9 without `lifts`: records beaten and Stronger aren't known — the badges hook
  is undefined then (as `recordsOf`), tested in `badges.test.ts`.
- Stronger with a first workout of bodyweight alone, later weighted sets: counts reps only — unit test.
- One workout reaching two tiers of one badge (a big volume): the badge's tier count says both, both
  have that date — unit test.
- Long exercise names at 320 px wrap and don't push the tier count off — e2e at 320 px.

---

### Task 1: Badge logic

**Files:**
- Create: `src/client/features/badges/badges.ts`, `src/client/features/badges/badges.test.ts`

**Interfaces:**
- Produces:
  - `type BadgeKind = 'workouts' | 'volume' | 'time' | 'beaten' | 'stronger'`
  - `interface Reached { startedAt: string; timezone: string }`
  - `interface Badge { key: string; kind: BadgeKind; exerciseId?: string; tiers: number[]; reached: (Reached | null)[]; amount: number; base?: { value: number; unit: 'kg' | 'reps' } }`
    — `tiers` are amounts (count, kg, minutes, count, fraction 0.1…); for Stronger `amount` is the
    best weight (kg) or reps and `tiers` are the needed weights/reps (base × (1 + p)).
  - `badgesOf(rows: WorkoutRow[] | undefined): Badge[] | undefined` — in the table's order, Stronger
    per exercise in order of first workout.
  - `earnedCount(b: Badge): number`, `latest(b: Badge): Reached | null`
  - `recentBadges(badges: Badge[], n: number): Badge[]` — by newest tier, newest first, ties in list
    order.
  - Tiers: `WORKOUT_TIERS = [1,10,25,50,100,250,500,1000]`, `VOLUME_TIERS = [10e3,50e3,100e3,250e3,500e3,1e6,2.5e6]`,
    `HOUR_TIERS = [10,25,50,100,250,500]` (minutes in `tiers`), `BEATEN_TIERS = [1,5,10,25,50,100,250]`,
    `STRONGER_STEPS = [0.1,0.25,0.5,1]`.

- [ ] Step 1: tests — workouts tier dates (1st and 10th workout); volume crossing two tiers in one
  workout; time from `workoutMinutes`; beaten: first workout beats nothing, heavier weight / same weight
  more reps / more bodyweight reps beat, equal doesn't, two sets in one workout count once; Stronger
  weighted (82.5 → 90.75 reaches +10 %, 90.5 doesn't), bodyweight-only base uses reps and ignores later
  weighted sets, weighted base ignores bodyweight sets; undefined without `lifts`; `recentBadges`
  order.
- [ ] Step 2: run `npx vitest run src/client/features/badges` → FAIL.
- [ ] Step 3: implement.
- [ ] Step 4: run → PASS. Commit.

### Task 2: Copy, logo and format

**Files:**
- Create: `src/client/features/badges/format.ts`, `format.test.ts`, `BadgeLogo.tsx`, `api.ts`
- Modify: `src/client/i18n/en.json`, `nl.json` (section `badges`)

**Interfaces:**
- `useBadges(): { data: Badge[] | undefined; isError: boolean }` (as `useRecords`).
- `badgeName(b, t, names: Map<string,string>)`, `tierLabel(b, tier: number, unit, t)`,
  `progressText(b, unit, t)` (`"37 of 50 workouts"`, `"97.5 of 103.2 kg · from 82.5 kg"`),
  `progressFraction(b): number` (0–1, from the previous tier, Stronger from the base).
- `BadgeLogo({ earned, size })`: hairline circle, lucide `Award`, `aria-hidden`.

- [ ] Tests for the texts in kg, lb and Dutch; implement; run; commit.

### Task 3: Progress section and badges page

**Files:**
- Create: `src/client/features/badges/RecentBadges.tsx`, `BadgesScreen.tsx`, `src/client/routes/badges.tsx`
- Modify: `ProgressScreen.tsx` (below `FavouriteRecords`), `AppShell.tsx` (`also: /^\/(totals|records|badges)$/`)

- [ ] Build both per the spec's sketches; spoken text as the records section; `npm run typecheck`, lint.
- [ ] Commit.

### Task 4: End-to-end

**Files:** Create `e2e/badges.spec.ts` (rows routed as in `records.spec.ts`).

- [ ] Progress shows the 3 most recent and opens `/badges`; earned/to earn with progress; lb; Dutch;
  axe dark and light; 320 px; a workout finished with the server unreachable earns a tier and deleting
  it takes it back.
- [ ] `npm run test:e2e -- badges` on the three devices → PASS. Commit.
