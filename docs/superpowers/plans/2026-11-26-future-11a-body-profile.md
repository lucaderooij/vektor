# Future 11a — Body profile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Body profile section in Settings (sex, height, birth date, weight and body fat histories)
with per-kind reminders, saved per user, working offline.

**Architecture:** Sex, height, birth date and the reminder choices are new settings fields (existing
settings sync). Weight and body fat entries are rows of a new `body_entries` table with their own API,
outbox ops and overlay, like routines. The reminder is a pure "is it due" function plus one pop-up
mounted in the shell.

**Tech Stack:** Zod 4, Drizzle + PostgreSQL 18 (PGlite in tests), Hono, React 19, TanStack Router and
Query, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-26-future-11a-body-profile-design.md`

## Global Constraints

- Branch `future-11a-body-profile` from `main` after the citation register is merged.
- Weights stored in kg with 4 decimals (`KG_DECIMALS`); shown in kg or lb by the setting.
- Every user-facing string in `en.json` and `nl.json`; touch targets ≥ 44 px; inputs ≥ 16 px; WCAG 2.2
  AA and axe in both themes; fits 320 px; Impeccable and DESIGN.md for every screen (`/impeccable`).
- Pop-ups through `Dialog` (middle of the screen, moved only by the keyboard); notices never move the
  page; no new dependency; one additive migration (`npm run db:generate`).
- Ranges: weight 20–400 kg; body fat 2–70 %, 1 decimal; height 100–250 cm, 2 decimals; birth date
  1900-01-01 to today; reminder days 1–90; defaults weight off/7, body fat off/30, sex `unstated`.

## Review Focus

- Settings cached on a device before 11a (no new fields) and an op queued before it: they read as the
  defaults, and a patch of another field doesn't clear them.
- Clearing height or birth date (patch value `null`) must clear; leaving a field out must keep it.
- The day boundary: "today" is in the settings' timezone, so a weigh-in at 00:30 in Tokyo is that day,
  and the reminder's due date follows it.
- Two devices add a weigh-in on the same day offline: the second is refused (409) and reported, with
  no duplicate row.
- Imperial height: every whole inch from 3 ft 4 in to 8 ft 2 in shows the same again after saving.

---

### Task 1: Shared schemas and pure logic

**Files:**
- Modify: `src/shared/settings.ts`, `src/shared/settings.test.ts`, `src/shared/units.ts`,
  `src/shared/units.test.ts`
- Create: `src/shared/body.ts`, `src/shared/body.test.ts`

**Interfaces:**
- Produces (settings):
  ```ts
  export const sexSchema = z.enum(['female', 'male', 'unstated']);
  export const reminderSchema = z.object({ on: z.boolean(), days: z.number().int().min(1).max(90) });
  // settingsSchema gains, each with .default(...) so older data parses:
  //   sex, heightCm: number|null, birthDate: string|null,
  //   weightReminder, bodyFatReminder, weightReminderSkippedOn: string|null, bodyFatReminderSkippedOn: string|null
  ```
  `settingsPatchSchema` takes each as optional (nullable ones accept `null`); `applySettingsPatch`
  keeps a field only when the patch's value is `undefined`.
- Produces (body):
  ```ts
  export const bodyKindSchema = z.enum(['weight', 'bodyFat']);
  export type BodyKind = z.infer<typeof bodyKindSchema>;
  export const BODY_RANGES: Record<BodyKind, { min: number; max: number; decimals: number }>;
  export const bodyEntrySchema: z.ZodType<{ id: string; kind: BodyKind; measuredOn: string; value: number; updatedAt: string }>;
  export const bodyEntriesSchema;            // { entries: BodyEntry[] }, oldest first
  export const createBodyEntrySchema;        // { id, kind, measuredOn, value }, value in its kind's range
  export const updateBodyEntrySchema;        // { measuredOn?, value? }, strict, non-empty
  export function latestEntry(entries: BodyEntry[], kind: BodyKind): BodyEntry | null;
  export function isReminderDue(kind: BodyKind, settings: Settings, entries: BodyEntry[], today: string): boolean;
  export function ageOn(birthDate: string, today: string): number;
  ```
- Produces (units): `cmToFeetInches(cm: number): { feet: number; inches: number }` (whole inches, 12
  carries) and `feetInchesToCm(feet: number, inches: number): number` (2 decimals).

- [ ] **Step 1: Failing tests.**
  - settings: `settingsSchema.parse` of the pre-11a defaults object gives `sex: 'unstated'`,
    `heightCm: null`, `weightReminder: { on: false, days: 7 }`, `bodyFatReminder: { on: false, days: 30 }`;
    `applySettingsPatch(s, { heightCm: null })` clears; `applySettingsPatch(s, { theme: 'light' })`
    keeps `heightCm: 182`; the patch refuses `heightCm: 99`, `days: 0`, `days: 91`, `birthDate: '1899-12-31'`.
  - body: `isReminderDue('weight', on/7, [], '2026-11-26')` true; entry on 11-19 → true on 11-26,
    false on 11-25; skip on 11-24 with entry on 11-19 → false on 11-30, true on 12-01; off → false.
    `ageOn('1995-03-04', '2026-03-03')` 30, `'2026-03-04'` 31; `'2000-02-29'` on `'2026-02-28'` 25,
    `'2026-03-01'` 26. Create refuses weight 19.9 and 400.1, body fat 1.9 and 70.1.
  - units: every whole inch from 40 to 98 inches round-trips through `feetInchesToCm` and
    `cmToFeetInches`; `cmToFeetInches(182)` is 5 ft 12 in → `{ feet: 6, inches: 0 }`.
- [ ] **Step 2: Run** `npx vitest run src/shared`. Expected: FAIL.
- [ ] **Step 3: Implement.** `isReminderDue`: off → false; no entry and no skip → true; else due when
  `today >= addDays(max(newest.measuredOn, skippedOn), days)` (dates compare as strings). Use
  `schedule.ts`'s date helpers where they exist.
- [ ] **Step 4: Run** the tests, `npm run typecheck`. Expected: PASS, clean.
- [ ] **Step 5: Commit** `Body profile: shared schemas, reminder rule and height units`.

### Task 2: Database, service and API

**Files:**
- Modify: `src/server/db/schema.ts`, `src/server/features/settings/service.ts`,
  `src/server/features/settings/routes.test.ts`, the API router that mounts feature routes
- Create: `drizzle/0008_body-profile.sql` (generated), `src/server/features/body/service.ts`,
  `routes.ts`, `service.test.ts`, `routes.test.ts`

**Interfaces:**
- Consumes: Task 1's schemas.
- Produces: `GET /api/body-entries` → `{ entries }`; `POST` (201 new, 200 same id again);
  `PATCH /:id`; `DELETE /:id` (204). Errors through `problem.ts`: 404 `not_found`, 409
  `body_entry_exists`, 400 validation as other routes.

- [ ] **Step 1: Failing tests** (PGlite, as the routines tests):
  - settings: PATCH of each new field round-trips; GET of a user saved before 11a has the defaults;
    `heightCm: null` clears.
  - body: create, list oldest first, same id twice → one row; a second id on the same kind and day →
    409; same day other kind → 201; patch date onto a taken day → 409; patch of a body-fat value of 80
    → 400; patch/delete of a missing id → 404 and no row created; another user's id → 404.
- [ ] **Step 2: Run** `npx vitest run src/server`. Expected: FAIL.
- [ ] **Step 3: Implement.** `user_settings` columns: `sex` (check), `height_cm numeric(5,2)` (check
  100–250), `birth_date date`, `weight_reminder_on boolean` false, `weight_reminder_days int` 7,
  `body_fat_reminder_on` false, `body_fat_reminder_days` 30 (checks 1–90), `weight_reminder_skipped_on
  date`, `body_fat_reminder_skipped_on date`. `body_entries`: `id uuid pk`, `user_id` (cascade),
  `kind text` (`weight`/`body_fat`, check), `measured_on date`, `value numeric(8,4)`, per-kind range
  check, unique `(user_id, kind, measured_on)`, timestamps. Map the reminder objects to columns in the
  settings service. Then `npm run db:generate` and read the SQL: additive only.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `Body profile: database, settings fields and the body entries API`.

### Task 3: Offline sync

**Files:**
- Modify: `src/client/sync/ops.ts`, `engine.ts`, `overlay.ts`, `refetch.ts`, `index.ts`, their tests;
  `src/client/features/workouts/useOfflineData.ts`
- Create: `src/client/features/body/api.ts`

**Interfaces:**
- Produces ops: `{ type: 'addBodyEntry', entryId, kind, measuredOn, value }`,
  `{ type: 'updateBodyEntry', entryId, patch }`, `{ type: 'deleteBodyEntry', entryId }`.
- Produces `overlayBodyEntries(base: BodyEntry[] | undefined, ops: Op[]): BodyEntry[] | undefined`
  (oldest first; a delete removes, an update merges; same-day add of the other device stays until the
  server refuses it).
- Produces in `features/body/api.ts`: `bodyEntriesQuery` (key `['body-entries']`), `useBodyEntries()`,
  `useAddBodyEntry()` (an add on a day that already has an entry of that kind queues an
  `updateBodyEntry` of that entry's value instead), `useUpdateBodyEntry()`, `useDeleteBodyEntry()`.
- `BaseQueries` gains `bodyEntries`; `'entryId' in op` selects it; `SYNCED_KEYS` gains `body-entries`.
  `overlaySettings` fills the new settings fields' defaults for `CachedSettings` from before 11a.

- [ ] **Step 1: Failing tests:** `toRequest` of each op; overlay add/update/delete and a delete of an
  unknown id; `overlaySettings` of a pre-11a cached object; refetch selects the body entries base for
  an `entryId` op; the add-on-a-taken-day rule (in `api.ts`'s pure builder).
- [ ] **Step 2: Run** `npx vitest run src/client`. Expected: FAIL.
- [ ] **Step 3: Implement**, following the routines ops. `useOfflineData` loads `bodyEntriesQuery`.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck`. Expected: PASS, clean.
- [ ] **Step 5: Commit** `Body profile: offline saving of body entries`.

### Task 4: The Body profile section in Settings

**Files:**
- Modify: `src/client/features/settings/SettingsScreen.tsx`, `src/client/components/DateField.tsx`
  (optional `min`/`max`, defaults as now), `src/client/i18n/en.json`, `nl.json`
- Create: `src/client/features/body/BodyProfileSection.tsx`, `HeightDialog.tsx`,
  `BirthDateDialog.tsx`, `format.ts`, `format.test.ts`

**Interfaces:**
- Produces `format.ts`: `formatHeight(cm: number, unit: WeightUnit): string` ("182 cm", "5 ft 11 in"),
  `formatBodyValue(entry, unit, language): string` ("80.4 kg", "177.2 lb", "18 %").

- [ ] **Step 1:** `/impeccable` for the section against DESIGN.md and the spec's sketch.
- [ ] **Step 2: Failing tests** in `format.test.ts` (both units, Dutch decimal comma), and an e2e test
  in `e2e/body.spec.ts`: Settings shows BODY PROFILE above Units with "Not entered" rows; Sex choice
  saves to the server; height 182 cm saved and cleared; imperial 5 ft 11 in shows the same again;
  birth date shows the age; reload keeps everything; axe in both themes; fits 320 px in Dutch.
  The e2e reset also resets the new settings and deletes body entries.
- [ ] **Step 3: Implement** the section, the two dialogs (Save, Clear, Cancel), and the strings.
- [ ] **Step 4: Run** the unit tests and `npx playwright test e2e/body.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `Body profile: the section in Settings`.

### Task 5: The weight and body fat pages

**Files:**
- Create: `src/client/routes/settings_.weight.tsx`, `settings_.body-fat.tsx`,
  `src/client/features/body/BodyEntriesScreen.tsx` (one screen, by kind), `EntryDialog.tsx`,
  `ReminderControls.tsx`
- Modify: `src/client/shell/AppShell.tsx` (Settings stays active on `/settings/*`; check `also`),
  `en.json`, `nl.json`, `e2e/body.spec.ts`

- [ ] **Step 1:** `/impeccable` for the page and the entry dialog.
- [ ] **Step 2: Failing e2e tests:** add a weigh-in (date starts at today, value at 75 kg without an
  entry, then at the latest); it shows on the page and the Settings row and is on the server; change
  it; delete it after confirming; adding on a day with an entry replaces its value (one row on the
  server); a date onto a taken day is refused in the dialog; 176.4 lb shows the same again; body fat
  the same with %; reminder on/off and Every 1–90 saved to the server; with the server unreachable
  (`e2e/online.ts`) a weigh-in survives reopening and syncs; a change to an entry deleted through the
  API is reported and re-creates nothing; axe both themes; 320 px.
- [ ] **Step 3: Implement.** Steppers: weight 0.1 kg / 0.2 lb, body fat 0.5 %, typable; dates not
  after `useToday()`.
- [ ] **Step 4: Run** `npx playwright test e2e/body.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `Body profile: weight and body fat pages with reminders`.

### Task 6: The reminder pop-up

**Files:**
- Create: `src/client/features/body/BodyReminder.tsx`
- Modify: the shell that mounts app-wide parts (beside `TimezoneSync`), `en.json`, `nl.json`,
  `e2e/body.spec.ts`

**Interfaces:**
- Consumes: `isReminderDue`, `useBodyEntries`, `useSettings`, `useToday`, `useActiveWorkout`.

- [ ] **Step 1: Failing e2e tests:** weight reminder on, no entries, reload → the pop-up is in the
  middle with the weight field; Add entry → an entry of today, gone after reload; with an entry 7 days
  ago → shown, 6 days ago → not; Skip → the server's `weightReminderSkippedOn` is today and a reload
  shows nothing; Escape → not shown until the next reload, then shown; both kinds due → one pop-up with
  both fields; a workout in progress → not shown, on Home either; axe both themes.
- [ ] **Step 2: Implement.** Shown only when settings and entries are loaded, no workout is in
  progress, the path isn't `/workout` and no `dialog[open]` exists; checked on mount and on
  `visibilitychange` to visible; "not now" is component state cleared on `visibilitychange`.
- [ ] **Step 3: Run** `npx playwright test e2e/body.spec.ts`. Expected: PASS.
- [ ] **Step 4: Commit** `Body profile: the reminder pop-up`.

### Task 7: Verify, Vektor test and records

- [ ] **Step 1:** `bash ci/validate.sh` locally (full unit, API and e2e on three devices). Expected:
  all pass. Self-review the diff (`/code-review`).
- [ ] **Step 2:** `bash scripts/preview.sh`, then send the owner the steps to check in "Vektor test" on
  the iPhone, and wait for their check.
- [ ] **Step 3:** After a passed check: PLAN.md (tick 11a's items, the check's date) and CHANGELOG.md
  on this branch, then `gh workflow run validate.yml --ref future-11a-body-profile`, the pull request,
  squash-merge when it passes, and `bash scripts/deploy.sh` (standing yes), watching the run on `main`.
