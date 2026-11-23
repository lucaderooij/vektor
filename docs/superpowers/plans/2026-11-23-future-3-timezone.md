# Future 3 — Automatic timezone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this
> plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The device timezone is saved quietly to the user's settings on every app load when it
changed, works offline, and the Settings screen shows it read-only.

**Architecture:** A nullable `user_settings.timezone` behind the existing settings API. The
client queues a quiet `setTimezone` outbox op (left out of visible counts, discarded when
refused) from a `TimezoneSync` component, compared against the effective settings.

**Tech Stack:** Drizzle + PGlite, Hono, Zod, React 19, TanStack Query, i18next, Vitest,
Playwright + axe.

**Spec:** [docs/superpowers/specs/2026-11-23-future-3-timezone-design.md](../specs/2026-11-23-future-3-timezone-design.md)

## Global Constraints

- Timezone: an IANA-style name, 1–64 characters, accepted by `Intl`; null = not known.
- Every user-facing string in `en.json` and `nl.json`. Touch targets ≥ 44 px, WCAG 2.2 AA.
- No new dependencies.

## Review Focus

1. Nothing visible when the timezone is saved (no "waiting to sync") → outbox count test, e2e.
2. A refused timezone is not retried in a loop and shows no refusal → engine test, once-per-load
   guard in `TimezoneSync`.
3. An old mirror / cached settings without timezone still work → schema and overlay tests.

---

### Task 1: Shared timezone validation and settings schema

**Files:** Create `src/shared/timezone.ts`, `src/shared/timezone.test.ts`; modify
`src/shared/settings.ts`.

- [ ] Tests: `isTimeZone` accepts `Europe/Amsterdam`, `America/Argentina/Buenos_Aires`, `UTC`,
  `Etc/GMT+1`; refuses `+01:00`, `Mars/Olympus`, `Etc/Unknown`, `''`, 65 chars, `../x`.
  `settingsSchema` parses an object without timezone as `timezone: null`; the patch schema
  refuses `timezone: null` and an invalid name; `applySettingsPatch` keeps and sets timezone.
- [ ] Fail → implement → pass → commit.

### Task 2: Database and API

**Files:** Modify `src/server/db/schema.ts`, `src/server/features/settings/service.ts`,
`src/server/features/settings/routes.test.ts`; generate `drizzle/0003_*.sql`.

- [ ] Tests: GET defaults include `timezone: null`; PATCH `{ timezone: 'Asia/Tokyo' }` saves and
  returns it, later patches keep it; `{ timezone: 'Mars/Olympus' }` → 400.
- [ ] Fail → column + check + `npm run db:generate` → pass → commit.

### Task 3: Quiet op through the outbox, engine and overlay

**Files:** Modify `src/client/sync/ops.ts`, `outbox.ts`, `engine.ts`, `overlay.ts` and their
tests.

- [ ] Tests: `pending`/`rejected` counts leave `setTimezone` out; `toRequest` maps it to
  `PATCH /settings { timezone }`; a 400 for it discards the op (no rejected op left); after
  `MAX_SERVER_ERRORS` 5xx it is discarded too; `overlaySettings` applies it in order; overlay
  on base data without timezone yields `timezone: null`.
- [ ] Fail → implement → pass → commit.

### Task 4: Detection

**Files:** Create `src/client/features/settings/timezone.ts` (+ test), `TimezoneSync.tsx`;
modify `src/client/routes/__root.tsx`, `src/client/features/workouts/api.ts`.

- [ ] Tests: `deviceTimezone()` returns the `Intl` name, null for invalid; `timezoneToQueue
  (device, saved, alreadyQueued)` decides when to queue; `offsetLabel('Asia/Tokyo')` is
  `UTC+09:00`, `UTC` is `UTC`.
- [ ] Fail → implement; `TimezoneSync` queues on load, on settings change and on becoming
  visible → pass → commit.

### Task 5: Settings screen and Dutch

**Files:** Modify `SettingsScreen.tsx`, `en.json`, `nl.json`.

- [ ] Read-only Timezone section; `npm test` (Dutch key test) → commit.

### Task 6: End-to-end

**Files:** Create `e2e/timezone.spec.ts`.

- [ ] Tokyo context: server settings poll to `Asia/Tokyo`, Settings shows it with `UTC+09:00`,
  no "waiting to sync", axe passes. New York context: server follows.
- [ ] `npm run build && npm run test:e2e` → pass → commit.

### Task 7: Records

- [ ] Main spec (data model and API lines), PLAN tick, CHANGELOG; `bash ci/validate.sh`; push;
  workflow run; PR; squash-merge.
