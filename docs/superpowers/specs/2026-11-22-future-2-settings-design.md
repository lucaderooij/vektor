# Future 2 — Settings (design)

Date: 2026-11-22. Source: PLAN.md, Future 2. The owner does not review steps (CLAUDE.md), so
the calls marked *builder's call* below are the builder's and are listed in the change log for
the owner to correct.

## Intent

A settings screen whose choices change how every screen shows weights, effort, colours and
text. It comes first among the extra features because every later screen (last time, routines,
home, progress) shows weights, volume and effort through these settings. Each choice is saved
**per user** on the server, so it carries over to accounts (Future 12) and to the owner's other
devices.

## Goals

1. **Units:** metric (kg) or imperial (lb). Weights stay stored in kg. Imperial shows and takes
   pounds; steppers move in pound steps. A weight typed in pounds shows the same number again.
2. **Effort unit:** RIR or RPE. Stored as RPE (RIR = 10 − RPE, Zourdos et al. 2016); the API
   keeps speaking RIR, the screens convert.
3. **Theme:** dark (Night, today's look) or light (a new light palette).
4. **Language:** English or Dutch, every string translated.
5. Works offline like the rest of the app: a change made without a connection applies at once,
   is kept on the device and syncs later.
6. No flash of the wrong theme or language when the app opens.

## Non-goals

- The automatic timezone (Future 3; the settings screen shows it from then on).
- "Follow the device" theme. The owner asked for light or dark. *Builder's call:* not added;
  easy to add later as a third option.
- Changing the manifest's splash colour per theme (the manifest is static; the splash stays
  Night).
- Per-device settings. Everything is per user.

## Anti-goals

- A weight entered in pounds that comes back as 44.99 or 45.01.
- A setting that silently doesn't apply on some screen (a stray "kg" or "RIR").
- A light theme that breaks contrast (WCAG 2.2 AA) or the catalogue look.

## Approaches considered

| | Approach | Trade-off | |
|---|---|---|---|
| A | Server table `user_settings` + `GET/PATCH /api/settings`; client reads it through the query cache and changes it through the **existing outbox** (`updateSettings` op), with a `localStorage` mirror for first paint | Per user, offline, same sync path as workouts; a little more code than local-only | **Chosen** |
| B | Settings only in `localStorage` | Simplest, but not per user, doesn't follow to accounts or other devices: fails the PLAN's "saved per user" | Rejected |
| C | Settings online-only (plain mutation) | No outbox code, but changing units in the gym without signal would fail | Rejected |

For weight precision:

| | Approach | |
|---|---|---|
| A | Keep `numeric(6,2)` kg, round lb on display | 45 lb → 20.41 kg → 44.996 lb: shows 45.00 only by luck of rounding; 0.01 kg steps are 0.022 lb, so some 2-decimal lb values don't survive | Rejected |
| B | `weight_kg numeric(8,4)` and convert with the exact factor | 0.0001 kg = 0.00022 lb, far below the 0.005 lb display rounding: every lb value with up to 2 decimals survives (checked exhaustively in a unit test) | **Chosen** |
| C | Store the entered unit and value alongside kg | Exact, but two sources of truth and every stat must pick one | Rejected |

## Design

### Data

- Migration `0002`: `sets.weight_kg` becomes `numeric(8,4)` (existing values are unchanged).
  The check `weight_kg >= 0` stays. API weights accept up to 4 decimals, 0–999.75 kg.
- New table `user_settings`: `user_id` (PK, FK users, cascade), `weight_unit` (`kg` | `lb`,
  default `kg`), `effort_unit` (`rir` | `rpe`, default `rir`), `theme` (`dark` | `light`,
  default `dark`), `language` (`en` | `nl`, default `en`), `created_at`, `updated_at`, check
  constraints on each enum. No row means all defaults.
- Shared schema `src/shared/settings.ts`: `settingsSchema`, `settingsPatchSchema` (partial,
  at least one field), `DEFAULT_SETTINGS`.

### API

- `GET /api/settings` → the user's settings (defaults when no row).
- `PATCH /api/settings` with a partial body → upserts and returns the full settings.
  Assignments, so replaying it is harmless (fits the outbox).

### Units (`src/shared/units.ts`)

- `KG_PER_LB = 0.45359237` (exact by definition; NIST Handbook 44, Appendix C, and the 1959
  international yard and pound agreement).
- `toKg(lb) = round(lb × KG_PER_LB, 4)`, `fromKg(kg) = kg / KG_PER_LB`.
- Display rounds to 2 decimals and drops trailing zeros (as today).
- Steppers: metric 2.5 kg steps, 0–999.75, 2 decimals (unchanged). Imperial
  *(builder's call)* **5 lb steps** (a 2.5 lb plate per side), 0–2204 lb, 2 decimals.
- A unit test checks every lb value 0.00–2204.00 in 0.01 steps survives `fromKg(toKg(x))`
  rounded to 2 decimals.
- The set draft keeps kg; the weight stepper converts at its edge, so switching units mid-set
  keeps the same load.

### Effort

- RIR mode: unchanged (0–9, 0.5 steps, + from empty starts at 2).
- RPE mode: 1–10, 0.5 steps, + from empty starts at **8** (= RIR 2, the same effort); − at 1
  empties it. Converted with the existing `rirToRpe`/`rpeToRir`.
- Labels follow: "RPE (rate of perceived exertion)", "RPE 8", "no RPE".
- The settings screen explains the scale with its citation (owner's rule: knowledge carries a
  citation): "RPE 10 means no reps left; RIR = 10 − RPE. Zourdos et al. (2016), J Strength Cond
  Res 30(1):267–275."

### Theme

- Night stays as is. A new light palette ("Day") is designed with Impeccable: the same
  structure, hairlines and accents, on a warm-white ground with a violet cast; violet and
  orange darkened enough for AA text contrast. The token contrast test covers both palettes.
- Applied as `data-theme="light"` on `<html>`, which overrides the colour tokens; `color-scheme`,
  the `theme-color` meta and the iOS status-bar style follow.
- First paint: a tiny inline script in `index.html` reads the `localStorage` mirror and sets
  `data-theme` and `lang` before the CSS paints.

### Language

- `src/client/i18n/nl.json` with every key of `en.json` (a unit test compares the key sets).
  Dutch dates use `nl-NL`.
- On change: `i18n.changeLanguage` and `<html lang>`.

### Client state and sync

- `['settings']` query, persisted like the other server data, added to the keys the sync
  refetches.
- Op `updateSettings { patch }` in the outbox; the overlay applies pending patches in order on
  top of the server settings. Effective settings = defaults ← `localStorage` mirror ← server ←
  pending patches.
- A `SettingsEffects` component applies theme and language whenever the effective settings
  change and writes the mirror.
- A `useDisplay()` hook gives the screens the weight formatter, unit label, stepper options and
  effort formatter for the current settings.

### Screen

- New **Settings** tab (gear icon) after Exercises; route `/settings`.
- Four sections, each a labelled two-option segmented control (a native radio group, so it is
  keyboard- and screen-reader-accessible): Units (Metric · kg / Imperial · lb), Effort (RIR /
  RPE, with the cited note), Theme (Dark / Light), Language (English / Nederlands).
- A choice applies immediately; there is no save button.

## Testing

- Unit: units round-trip, stepper options, effort conversion per mode, overlay of settings
  patches, Dutch keys complete, both palettes' contrast.
- API (PGlite): defaults, patch and upsert, validation, 4-decimal weights stored and returned.
- End-to-end on iPhone, Android and desktop viewports: switch to imperial and log 45 lb (shows
  45 again after reload), switch to RPE, light theme passes axe, Dutch labels, settings survive
  a reload and come from the server; a change made with the server unreachable applies and syncs.

## Left to the builder

Exact Dutch wording, the Day palette values (via Impeccable), component structure.

## Needs the owner afterwards

A check on the real iPhone: the light theme's status bar and the settings carrying over after
reopening the installed app.
