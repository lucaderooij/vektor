# Future 3 — Automatic timezone (design)

Date: 2026-11-23. Source: PLAN.md, Future 3, and the owner's decision of 2026-11-22 ("the device
timezone is detected quietly on every app load and saved when it changes"). The owner does not
review steps (CLAUDE.md), so the calls marked *builder's call* below are the builder's and are
listed in the change log for the owner to correct.

## Intent

Later screens count "today" and "this week" (Home, item 7) and progress stats (items 8–11) in
the user's own timezone. Each workout already records the device timezone it was logged in;
this item gives the **user** a current timezone, saved per user next to the other settings, so
those later features (on the client or the server) have one to use. It follows the device the
owner is using, without anyone ever setting it.

## Goals

1. On every app load, read the device's IANA timezone (`Intl.DateTimeFormat().resolvedOptions()
   .timeZone`) and save it to the user's settings when it differs from the saved one.
2. Quiet: no prompt, no visible wait, no "1 change waiting to sync", no refusal notice.
3. Works offline: detected without a connection, it applies at once on the device and syncs
   later, like every other change.
4. The Settings screen shows it read-only.

## Non-goals

- Using the timezone anywhere yet: Home and Progress don't exist; they use it when built.
- Choosing a timezone by hand. The owner asked for automatic only.
- Changing how workouts record their own timezone (they keep the device timezone at start).

## Anti-goals

- A visible change notice or sync count caused by something the user didn't do.
- A loop that keeps re-sending a timezone the server refuses.
- Old saved data on the device (the settings mirror and cached settings from before this
  version, which have no timezone) breaking the first frame or the Settings screen.

## Approaches considered

| | Approach | Trade-off | |
|---|---|---|---|
| A | A `timezone` column in `user_settings`, set through `PATCH /api/settings`; the client queues it through the outbox as its own **quiet** op type (`setTimezone`), left out of the visible counts | Per user, offline, same sync path; a small special case in the outbox counts and the engine | **Chosen** |
| B | The same, but through the normal `updateSettings` op | No new op type, but every load in a new timezone shows "1 change waiting to sync" and a refusal would ask the user to discard a change they never made: fails "quietly" | Rejected |
| C | No setting: the server uses the timezone of the latest workout | Nothing to sync, but stale until the next workout starts, and not "on every app load" | Rejected |
| D | Device-only (localStorage) | Not per user; a server-side stat could never use it | Rejected |

## Design

### Data and API

- Migration `0003`: `user_settings.timezone text` (nullable; null = not known yet), check
  `timezone is null or char_length(timezone) between 1 and 64`.
- `src/shared/timezone.ts`: `isTimeZone(name)` — an IANA-style name (letters, digits, `_`, `+`,
  `-`, separated by `/`) that `Intl` accepts — and `timezoneSchema` (string, 1–64, `isTimeZone`).
  Shared by the server (validation) and the client (it never queues a name the server would
  refuse). Offsets such as `+01:00`, which newer `Intl` versions accept, are refused: the field
  holds IANA names.
- `settingsSchema` gains `timezone: timezoneSchema.nullable()`, defaulting to `null` when absent
  (so an old mirror still parses). `DEFAULT_SETTINGS.timezone = null`.
- `settingsPatchSchema` takes `timezone` as a valid name (not null: it can't be cleared).
- `GET /api/settings` returns it; `PATCH /api/settings` saves it like any other field.

### Client

- `deviceTimezone()` in `src/client/features/settings/timezone.ts`: the device's timezone, or
  null when the device reports none or an invalid one. Starting a workout uses it too (it falls
  back to `UTC` there, since a workout needs one; today it reads `Intl` directly).
- New op `setTimezone { timezone }`: sent as `PATCH /settings { timezone }`, overlaid on the
  settings like `updateSettings`. It is **quiet**: the outbox's `pending` and `rejected` counts
  leave it out (so no notice mentions it), and when the server refuses it (4xx, or the 5xx
  limit), the engine discards it instead of marking it rejected.
- `TimezoneSync` (rendered next to `SettingsEffects` in the root route): compares the device
  timezone with the effective settings' timezone and queues `setTimezone` when they differ.
  It runs on load and again whenever the effective settings change (the server's answer may
  arrive after the mirror), and re-reads the device timezone when the app becomes visible
  again. It queues a given timezone at most once per load, so a refused one is never retried in
  a loop. *Builder's call:* also checking when the app comes back to the foreground, because an
  installed iPhone app often resumes without reloading; that is the case after a flight.
- Effective settings tolerate cached server data without a timezone (from before this version):
  a missing timezone reads as null.

### Settings screen

A read-only section after Language, in the same hairline-topped layout: label "Timezone", the
name (underscores shown as spaces, e.g. "America/New York"), and a meta line with the current
UTC offset and "Set automatically from this device." When none is known: "Not known yet".
*Builder's call:* the offset is shown because a bare city name doesn't say how far off it is;
the name is shown with spaces because it reads better and is otherwise exact.

Dutch: "Tijdzone", "Automatisch ingesteld vanaf dit apparaat.", "Nog niet bekend".

## Testing

- Unit: `isTimeZone` (valid names, `UTC`, `Etc/GMT+1`, refused offsets, junk, empty, too long);
  settings schema parses an old mirror without timezone; overlay applies `setTimezone`; outbox
  counts leave quiet ops out; engine sends `setTimezone` and discards a refused one; the offset
  label.
- API: defaults have `timezone: null`; PATCH saves it; an invalid name is a 400.
- End-to-end (iPhone, Android, desktop): with the browser's timezone set to `Asia/Tokyo` the app
  saves it on load, no "waiting to sync" appears, and Settings shows "Asia/Tokyo"; opened again
  as `America/New_York` the saved timezone follows.

## Left to the builder

File layout within the features above, the exact offset format (`UTC+01:00`), and test names.
