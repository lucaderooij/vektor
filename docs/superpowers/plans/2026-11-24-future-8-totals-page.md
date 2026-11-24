# Future 8 — Totals page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this
> plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four metrics side by side on Progress, for a saved period that is chosen on a totals page,
which also takes a date range.

**Architecture:** On the branch of `2026-11-24-future-8-totals.md`, which it builds on. The period is a
setting (`totalsPeriod`), so it syncs like the others. Every figure still comes from the rows on the
device: `totalsIn` takes a span of days instead of a period.

**Tech Stack:** Drizzle + PGlite, Hono, Zod 4, React 19, TanStack Query/Router, i18next, Vitest,
Playwright + axe.

**Spec:** [docs/superpowers/specs/2026-11-24-future-8-totals-design.md](../specs/2026-11-24-future-8-totals-design.md)

## Global Constraints

- No new dependency; one additive migration.
- Every user-facing string in `en.json` and `nl.json`. Touch targets ≥ 44 px, WCAG 2.2 AA in both
  themes, fits 320 px. Nothing orange.
- The tab labels and their tests stay as they are (the owner, 2026-11-24).

## Review Focus

1. Another setting is changed → the period stays (a Zod default must not slip into a patch) (Task 1).
2. Settings cached by the version before → read as `all`, the screens work (Task 1).
3. A date range with an empty, reversed or out-of-range date → a message and "–", no crash (Task 2, 4).
4. The edges of a span: first and last day, 29 days back, 29 February, a workout in another timezone
   (Task 2).
5. A volume of 99 999.6 → "100k", never "100 000"; the rule is by the unit shown (Task 2).

---

### Task 1: The setting

**Files:** Modify `src/shared/settings.ts`, `src/server/db/schema.ts`,
`src/server/features/settings/service.ts`, `src/client/sync/overlay.ts`; their tests; create
`drizzle/0006_totals-period.sql` with `npm run db:generate -- --name totals-period`,
`src/shared/settings.test.ts`.

**Produces:** `totalsPeriodSchema = z.enum(['all', 'year', 'month', 'days30'])`, `type TotalsPeriod`,
`Settings['totalsPeriod']` (default `'all'`).

- [ ] Tests: settings without it parse as `all`; a patch of another setting holds only that; a patch
  of it, and an unknown period refused (400); saved and kept through other changes; cached settings
  without it read as `all`, with and without an unsynced change of it.
- [ ] Fail → implement → pass → commit.

### Task 2: The calculations

**Files:** Modify `src/client/features/progress/totals.ts` + test, `src/client/features/workouts/format.ts`
+ `format-figures.test.ts`.

**Produces:**

```ts
interface Span { from: string | null; to: string | null }   // days, both count; null: open
spanOf(period: TotalsPeriod, today: string): Span
totalsIn(span: Span, workouts: WorkoutTotals[]): Totals      // + averageKg: number | null
rangeProblem(range: { from: string; to: string }): 'date' | 'order' | null
rangeFor(period: TotalsPeriod, today: string, first: string | null): { from: string; to: string }
rangeText(range, language): string                           // "1–24 November 2026"
formatShortVolume(kg: number, unit: WeightUnit): string      // "103k"
```

- [ ] Tests: `spanOf` per period, `days30` over a month's end and 29 February; a day before, on and
  after each edge; a leap-day range; average of 3 workouts, one of them 0 kg, and none → null;
  `rangeProblem` for '', '1999-12-31', '2101-01-01', from after to, the same day → null; `rangeFor`
  all (first day, none, first after today), year, month, days30; `formatShortVolume` 99 999 →
  "99 999", 99 999.6 → "100k", 103 000 → "103k", 103 600 → "104k", 1 248 300 → "1 248k", 45 400 kg in
  lb → "100k".
- [ ] Fail → implement → pass → commit.

### Task 3: The screens

**Files:** Create `progress/{TotalsScreen,TotalsMetrics,useTotals}.tsx|ts`, `routes/totals.tsx`; modify
`progress/ProgressScreen.tsx`, `components/Segmented.tsx` (options that wrap), `shell/AppShell.tsx`
(`also: ['/totals']`), `en.json`, `nl.json`.

Copy (en): "Totals · {{period}}", "All time", "Year", "Month", "Last 30 days", "Date range", "Period",
"From", "To", "Enter dates from 2000 to 2100.", "The end date is before the start date.", "Avg.
volume", "Average volume per session".

- [ ] Build with DESIGN.md; tests, typecheck, lint pass; screenshots at 320, 402 and desktop, both
  themes, both languages → commit.

### Task 4: End to end

**Files:** Modify `e2e/progress.spec.ts`; `e2e/shell.spec.ts` (axe path `/totals`).

- [ ] Four metrics beside each other at 402 px, the section opens `/totals`, back; the Progress tab
  active on both; no link to `/totals` in the navigation.
- [ ] Every period's figures on both screens; the choice survives a reload, is on the server, and works
  with the server unreachable (synced once).
- [ ] A date range: figures, both edges count, message and "–", never on Progress or the server.
- [ ] "k" on Progress, exact on the totals page and spoken; lb; Dutch; empty; couldn't be loaded.
- [ ] axe in both themes on both screens; 320 px in Dutch: no sideways scroll.
- [ ] All end-to-end tests; deliberate breaks → commit.

### Task 5: Record

- [ ] `.impeccable/design-full.md`, PRODUCT.md, the design document, PLAN.md (owner check open, the
  owner's decision on the Workouts tab), CHANGELOG.md. Full local tests; self-review. Push,
  `bash scripts/preview.sh`. **Stop there.**
