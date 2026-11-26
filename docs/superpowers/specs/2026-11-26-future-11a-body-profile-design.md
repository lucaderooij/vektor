# Future 11a — Body profile (design)

Date: 2026-11-26. Source: PLAN.md, Future 11 and 11a, approved by the owner on 2026-11-26 (marked
_owner_). Calls marked _builder's call_ are the builder's and go in the change log for the owner to
correct. The owner checks the result in "Vektor test".

## Intent

The charts (11b) answer "are my lifts still going up?". Two of their measures need the owner's body:
a bodyweight chart, and strength relative to bodyweight (_owner_). Strength standards later (13b) need
sex, age and height too (_owner_). This step lets the owner keep that data, and reminds them to weigh
in, so the charts have weigh-ins to work with.

## Goals

1. A **Body profile** section in Settings (_owner_) with sex, height, birth date, weight and body fat.
2. **Sex:** female, male or not stated; anything that needs a sex is hidden while it is not stated
   (_owner_; nothing needs it yet).
3. **Height** in cm, or ft/in with imperial; **birth date**, so the age stays right (_owner_).
4. **Weight** and **body fat %** as dated histories of entries, the latest shown; body fat optional and
   approximate; weight in kg or lb by the setting (_owner_).
5. Entries are **added, changed and deleted** in Settings; a new one starts at today (_owner_). An entry
   can always be added by hand (_owner_).
6. **Reminders** per kind: on or off, every 1–90 days, weekly for weight and monthly for body fat to
   start; a pop-up in the middle of the screen when the app is opened and an entry is due, never during
   a workout, with "Add entry" and "Skip" (until the next interval) (_owner_).
7. Every field may be left empty (_owner_). Works offline and syncs; English and Dutch; both themes.

## Non-goals

- Charts of any of this, and relative strength: 11b.
- Bodyweight exercises and their share: 11b.
- Strength standards: 13b. Body fat estimated from measurements (tape, calipers): not asked.
- Push notifications: they would go through Apple's and Google's servers (_owner_, 2026-11-26).

## Anti-goals

- Nagging: a pop-up during a workout, on top of another dialog, or again right after a skip.
- A pop-up or notice that moves the page (CLAUDE.md).
- A weigh-in that can't be corrected or removed.
- Body data leaving the owner's server, or a field that must be filled in.

## Approaches considered (_builder's call_)

| | Approach | Trade-off | |
|---|---|---|---|
| A | Sex, height, birth date and the reminder choices in `user_settings`; entries in their own table, one row each | Settings already save per user and sync offline; entries made on two devices merge, each its own row; one additive migration | **Chosen** |
| B | Everything in the settings, entries as a list | No table, but the last device to change the list overwrites the other's entries | Rejected |
| C | A separate `body_profiles` table for the single fields | A second sync path for what has the shape of settings | Rejected |

## Design

### Data

**Settings** (`user_settings`, `shared/settings.ts`; additive columns with defaults, so settings saved
before read as empty):

| Field | Values | Default |
|---|---|---|
| `sex` | `female`, `male`, `unstated` | `unstated` |
| `heightCm` | 100–250, 2 decimals (5 ft 11 in shows as 5 ft 11 in again) or null | null |
| `birthDate` | `YYYY-MM-DD`, from 1900-01-01 to today, or null | null |
| `weightReminder` | `{ on: boolean, days: 1–90 }` | off, 7 |
| `bodyFatReminder` | `{ on: boolean, days: 1–90 }` | off, 30 |
| `weightReminderSkippedOn`, `bodyFatReminderSkippedOn` | a date or null | null |

Reminders start off and are turned on in Settings (_builder's call_: no pop-up the owner didn't ask
for). The skip date is in the settings, so a skip on the iPhone holds on the desktop too. A change can
clear a nullable field: the patch must tell "set to null" from "not given" (today's
`applySettingsPatch` uses `??`, which can't).

**Entries** (new table `body_entries`; client-generated UUID, `user_id`, `updated_at`):

| Column | |
|---|---|
| `kind` | `weight` or `body_fat` |
| `measured_on` | a date, the user's local day; not after today |
| `value` | weight: kg, 4 decimals as set weights, 20–400 kg; body fat: %, 1 decimal, 2–70 (_builder's call_) |

One entry per kind per day (_builder's call_; unique on user, kind, day). On the device, adding on a
day that already has an entry says so, and saving replaces that entry's value; changing an entry's
date onto a taken day is refused in the dialog. On the server, a create for a taken day
with another id, or a change of date onto one, is refused (409) and reported as any refused change.

**API:** `GET /api/body-entries` (all, oldest first), `POST /api/body-entries` (create; the same id
again is accepted), `PATCH /api/body-entries/:id`, `DELETE /api/body-entries/:id`; a change to an
entry deleted elsewhere is refused (404) and re-creates nothing.

**Offline:** three new ops (create, update, delete) in the outbox, an overlay for the entries' list,
the query synced, refetched and persisted like routines. Opened at Home only, the entries are on the
device (the reminder needs them).

### Settings

```
Settings
-------------------------------------------
BODY PROFILE
Sex          [ Female | Male | Not stated ]
Height                            182 cm  >
Birth date               4 Mar 1995 · 31  >
Weight                   80.4 kg · 24 Nov >
Body fat                    18 % · 1 Nov  >
-------------------------------------------
Units                       [ Metric | Imperial ]
…
```

- The section is above the display choices (_builder's call_: weigh-ins are what the owner opens
  Settings for most). Empty fields read "Not entered".
- **Sex:** a segmented choice, as the other settings. No i: nothing uses it yet, so there is nothing to
  explain (_builder's call_; 13b adds one).
- **Height:** a dialog with a stepper in cm, or ft and in with imperial; Save and Clear.
- **Birth date:** a dialog with the date picker (from 1900, not after today; `DateField` needs `min`
  and `max`); the row shows the age in years; Save and Clear.
- **Weight** and **Body fat** open their pages.

### Weight and body fat pages (`/settings/weight`, `/settings/body-fat`)

```
< Settings
Weight
[ Add weigh-in ]
-------------------------------------------
REMINDER                    [ Off | On ]
Every                     [ −  7 days  + ]
-------------------------------------------
HISTORY
24 Nov 2026                      80.4 kg  >
17 Nov                           80.9 kg  >
```

- Not in the navigation; the Settings tab stays the active one.
- **Add:** a dialog with the date (today to start, not after today) and the value as a stepper,
  starting at the latest entry, or 75 kg (165 lb) and 20 % without one (weight steps 0.1 kg or 0.2 lb,
  body fat 0.5 %; all _builder's call_), and typable. Save.
- **A row** opens the same dialog to change it, with Delete, which confirms (DESIGN.md).
- **Reminder:** on or off; "Every" shows only when on.
- History newest first; the year only when it isn't this one. Empty: "No weigh-ins yet."

### The reminder pop-up

```
        ┌──────────────────────────────┐
        │ Time to weigh in             │
        │ Weight      [ −  80.4 kg  + ]│
        │ Body fat    [ −   18 %    + ]│
        │ [ Add entry ]   [ Skip ]     │
        └──────────────────────────────┘
```

- **Due:** a kind's reminder is on, and no entry of that kind yet, or today is at least `days` after the
  later of its newest entry and its skip date. "Today" is in the settings' timezone.
- **When:** once the settings and entries are on the device, when the app is opened and when it comes
  back to the front; never while a workout is in progress or on the workout screen, and never over
  another dialog. Kinds due together share one pop-up (_builder's call_).
- **Add entry** saves every kind shown as an entry of today, with the value in its field (unchanged
  from the latest counts: the same weight is a weigh-in too). **Skip** sets the skip date of every kind shown to today. Closing it otherwise
  (Escape) is "not now": it comes back the next time the app is opened (_builder's call_).
- In the middle of the screen, moved only by the keyboard (CLAUDE.md, `Dialog`).

## Constraints

English and Dutch strings (`nl.json`, checked by the test); touch targets ≥ 44 px; inputs ≥ 16 px;
WCAG 2.2 AA and axe in both themes; fits 320 px (the three sex options in Dutch too); no new
dependency; one additive migration; every user-owned row has `user_id`; idempotent creates. No source
is shown, so the citation register is unchanged.

## Left to the builder

File layout and component splits; exact copy; how the reminder learns the app came to the front.
