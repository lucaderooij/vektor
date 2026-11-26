# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(An installable PWA. Primary device: the owner's iPhone 17, Safari/WebKit, iOS 27. Must also
work on Android Chrome and desktop browsers.)

## Users

One person for now: the owner, training alone in the gym. Their job on the main surface is
logging a strength workout as it happens — phone in one hand, between sets — recording weight,
reps and optional effort (RIR) quickly and correctly. Desktop use is secondary: looking back at
completed workouts. Multiple accounts arrive later; until then the owner is the only user.

## Product Purpose

A self-hosted strength-training logger. Version 1 lets the owner add exercises, log workouts
(exercises with sets of weight, reps and optional RIR), see completed workouts newest first, fix
mistakes, and keep everything across app closes, container restarts and PC restarts. Success for
version 1 is a reliable, installable logging flow on the iPhone; the owner starts using the app
for real once the exercise knowledge base exists (a later step).

## Positioning

- **Own data, no paywall.** Runs on the owner's PC, reached only over their own Tailscale
  network. Every feature is free; nothing is locked behind a subscription, and nothing leaves
  the owner's machine and tailnet.
- **Cited, trustworthy.** Every piece of training knowledge the app shows carries a reputable
  scientific citation. In version 1 the only such knowledge is the RIR ↔ RPE mapping (Zourdos
  et al. 2016, J Strength Cond Res 30(1):267–275).

## Operating Context

- Used mid-workout in a gym: one hand, short glances between sets, possibly sweaty fingers and
  bright or dim lighting; the phone may be set down between sets.
- Reached at `https://vektor.<tailnet>.ts.net` over Tailscale (from step 4), installed to the
  iPhone home screen and opened as an app.
- The PC hosting it may be off; the app must show a clear offline state rather than fail
  silently. Saving is disabled offline in version 1 (offline saving is the first future priority).

## Capabilities and Constraints

- Version 1: exercises (add, rename, delete; names unique ignoring case); start or resume a
  workout (one in progress at a time); add exercises, including creating one inline; log, edit
  and delete sets with weight (kg, 2.5 kg steps, 0 = bodyweight), reps and optional RIR (0.5
  steps); remove an exercise; finish or discard a workout; history newest first with detail,
  edit and delete. Deletes ask for confirmation; there is no undo.
- Effort is stored as RPE and shown as RIR or RPE, as chosen in Settings (RIR = 10 − RPE).
- Settings (per user, Future 2): units metric or imperial (weights always stored in kg),
  effort RIR or RPE, theme dark (Night) or light (Day), language English or Dutch. Every
  user-facing string goes through i18n and exists in both languages.
- No paid services, analytics, trackers, ads or telemetry; nothing that can't be self-hosted.
  No third-party font or asset CDNs at runtime.
- Built since version 1: offline saving (Future 1), settings (Future 2), automatic timezone
  (Future 3), last time and editing (Future 4), routines (Future 5): exercises with planned
  sets (weight and effort may be left open), repeating on days of the week or every n days;
  planned workouts (Future 6): a workout started from a routine, logged against a copy of its plan;
  the Home tab (Future 7): the week, today, completed against planned workouts and volume, and
  starting a workout; and the Progress tab with totals (Future 8): time, workouts, volume and average
  volume per session, of a chosen period, and a totals page for choosing it or a date range; and a
  History page, opened from Home, that sorts and filters all workouts (the Workouts tab is gone); and
  personal records (Future 9): of up to 3 favourite exercises on Progress, and of every exercise on
  their own page, where favourites are chosen; and badges (Future 10): tiers of workouts, volume, time,
  records beaten and getting stronger per exercise, the 3 most recent on Progress and all on their own
  page, each with the same placeholder logo until the badge designs (Future 14).
- Later (designed for, not built): charts on the Progress tab, knowledge base, accounts. The navigation has five tabs (Home, Routines, Exercises, Progress, Settings);
  Knowledge needs another place than a sixth.

## Brand Commitments

- The name "Vektor".
- Brand colours: **purple and orange** (owner, 2026-11-22).
- A **luxurious** feeling (owner, 2026-11-22).
- Visual world chosen by the owner: a doujin event circle catalogue (dense numbered grid of
  cells with codes, the active item circled in pen, a hall map keyed to the codes), rendered
  luxuriously (owner, 2026-11-22). The look is minimalistic, modern and high-end: restrained
  radii, hairline structure, generous space, purple and orange used as accents (owner,
  2026-11-22). No hand-drawn or sketched elements: the catalogue lends only its structure
  (codes, numbered cells, the active item ringed), rendered with precise, quiet marks.

## Workout Screen Layout (owner, 2026-11-22)

- A workout's exercises are stacked vertically. Only the active exercise is expanded; the others
  stay collapsed unless the user taps one, which expands it.
- Free-form workout: an "Add exercise" button sits at the bottom of the exercise list.
- Routine (planned) workout, when routines exist: the planned exercises are listed underneath
  each other, and a subtle progress bar sits at the top of the screen. The bar is segmented,
  one segment per exercise, and each segment fills per planned set as sets are logged.
- Only the set being worked on now is highlighted. Logged sets are not highlighted.
- A set not started yet shows its planned weight × reps, clearly marked as planned and not
  filled in.
- A finished exercise shows a tick (no "done" text).

## Evidence on Hand

No real training data, users, testimonials or content yet. Exercises added in version 1 are
throwaway. Do not fabricate example histories presented as real.

## Product Principles

1. **Logging comes first.** The fastest correct path to recording a set beats every other
   concern on the workout screen.
2. **The owner's data is theirs.** Nothing leaves the owner's machine and tailnet; no feature
   depends on an outside service.
3. **No unsourced claims.** Anything presented as training knowledge cites its source.
4. **Built to grow.** Version 1 structures (navigation, data, components) leave room for the
   planned tabs and accounts without rework.

## Accessibility & Inclusion

WCAG 2.2 AA. Touch targets at least 44 px, inputs at least 16 px (no iOS zoom), number keyboards
for numeric fields, iOS safe areas respected, usable one-handed.
