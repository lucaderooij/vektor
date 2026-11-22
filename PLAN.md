# Vektor — Plan

Design: [docs/superpowers/specs/2026-11-22-vektor-design.md](docs/superpowers/specs/2026-11-22-vektor-design.md)

**Status (2026-11-22):** version 1 is complete (steps 1–8), and Future 1 (offline saving) is
built. Next: Future 2, extra functionality.

Each step gets a detailed TDD plan in `docs/superpowers/plans/` just before it is built. When a
step is done: tick it here, add its change log to `CHANGELOG.md`, report it to the owner, and
continue with the next step (see the change flow in [CLAUDE.md](CLAUDE.md)).

## Version 1

Goal: add an exercise, log workouts (exercises with sets of weight, reps and optional RIR), view
completed workouts, and keep everything after restarting the app — installed as a PWA on the
owner's iPhone, reachable over Tailscale, backed up daily.

- [x] **1. Repository, skeleton and CI**
  Private repo `Alpacode-projects/vektor`; Node 24 project with a Vite + React app served by a
  Hono server; dev/build/format/lint/typecheck/test scripts; Playwright set up for iPhone
  (WebKit), Android (Chromium) and desktop; `ci/validate.sh` and `.github/workflows/validate.yml`;
  `/api/health`; a placeholder page.
  Done when:
  - [x] The Validate workflow passes on `main` on the central runner.
  - [x] `npm run dev` shows the placeholder page.
  - [x] Unknown `/api/*` routes return a JSON 404, other paths return the app.

- [x] **2. Database, data model and Docker stack**
  Drizzle schema and first migration (owner user, exercises, workouts, workout_exercises, sets,
  all with `updated_at`); PGlite test harness; Dockerfile; Compose with `app` + `db`,
  healthchecks, migrations on start-up; separate dev database.
  Done when:
  - [x] Integration tests against PGlite pass in CI.
  - [x] `docker compose up` serves the app with a healthy database.
  - [x] Data survives `docker compose down` / `up` (checked with a row written by `psql`; no write
        API exists yet, so the API round-trip is checked again in steps 5 and 7).

- [x] **3. Design foundation (Impeccable)**
  `/impeccable init`; DESIGN.md and design tokens; app shell with navigation (Workouts,
  Exercises); base components (button, number stepper, list row, dialog); i18n wiring; app icon.
  Done when:
  - [x] The shell renders on iPhone, Android and desktop viewports as described in DESIGN.md.
  - [x] The axe accessibility check passes.

- [x] **4. Remote access and PWA**
  Tailscale container with HTTPS serve; manifest, icons, service worker, offline shell, update
  prompt, iOS install hint. Needs the owner: enable HTTPS certificates in the Tailscale admin
  console and create an auth key.
  Done when:
  - [x] The iPhone opens `https://vektor.<tailnet>.ts.net` over Tailscale.
  - [x] Vektor installs to the iPhone home screen and opens as an app.
  - [x] With mobile data off, the installed app opens and shows the offline state.

- [x] **5. Exercises**
  API and screen to add, rename and delete exercises (names unique, case-insensitive; used
  exercises cannot be deleted).
  Done when:
  - [x] Tests pass.
  - [x] An exercise added on the phone is still there after closing and reopening the app.

- [x] **6. Logging a workout**
  Start or resume a workout; add exercises (including creating one inline); log, edit and delete
  sets with weight, reps and RIR (+/− buttons and typing); remove an exercise; finish or discard.
  The service must refuse adding an exercise that belongs to another user (the database's
  ownership keys cannot cover exercises, because library exercises will have no owner).
  Done when:
  - [x] The end-to-end test logs a full workout on iPhone and Android viewports.
  - [x] Reloading mid-workout resumes the workout.
  - [x] The owner can log a workout on the iPhone.

- [x] **7. History**
  Completed workouts by date, newest first; workout detail with edit and delete.
  Done when:
  - [x] A completed workout is listed and editable after closing the app.
  - [x] It is still there after restarting the containers.

- [x] **8. Backups**
  `backup` service: daily `pg_dump` into `D:\vektor-backup` (create the folder if missing),
  14-day retention, catch-up backup when the newest one is older than 24 hours; on-demand backup
  and restore scripts.
  Done when:
  - [x] A backup file appears on schedule and on demand.
  - [x] Restoring a backup into a scratch database reproduces the data (automated check).

## Future

Not built in version 1, but the design leaves room for each. In the owner's priority order:

### 1. Offline saving ✓
Log and edit workouts without a connection; changes sync when back online. Prepared for by
client-generated IDs, idempotent creates and `updated_at` on every table. Plan:
`docs/superpowers/plans/2026-11-22-future-1-offline-saving.md`.

Done when:
- [x] A whole workout can be logged with the server unreachable, survives closing and
      reopening the app, and syncs once the server is back. The end-to-end test does this on
      iPhone, Android and desktop viewports; on Chromium it also does it fully offline with
      the service worker.
- [x] A workout started online stays visible when the app is reopened with the server down
      (end-to-end).
- [x] Changes the server refuses are reported and kept until a confirmed discard
      (end-to-end).
- [x] The owner logs a set on the iPhone with mobile data off, reopens the app, turns data
      back on, and sees the set synced. Passed 2026-11-22.

### 2. Extra functionality
- **Home tab:** week days at the top with planned sessions marked and today highlighted; today's
  workout (completed, or quick start for the planned one); a widget with completed / planned
  workouts this week and completed / planned volume; a quick-start button that offers the
  planned workout or a free-form session.
- **Workout session screen:** all planned exercises (name, drawing, planned sets, weight, reps);
  the active exercise with name, drawing, last time's stats, and planned sets with weight, reps
  and RIR/RPE, pre-filled from last time and adjustable with buttons; add sets; edit sets and
  exercises after completing them; rearrange exercises.
- **Routine builder tab:** create, customise and manage workout sessions; make them recurring.
- **Progress tab:** totals (time spent, completed workouts, completed volume); PRs for up to 5
  favourited exercises (subtly pressable, opens all PRs with favourite / unfavourite); badges (3
  most recent in the overview; a badges screen with earned and still-available badges, each with
  its own logo, name and progress); easy, intuitive customisable progress charts that can be
  saved and update with new data.
- **Accounts:** multiple users, email + password login, persistent login. Still reachable only
  over Tailscale until the owner says otherwise. Signing out must clear the device's saved
  data and outbox (IndexedDB database `vektor`, from offline saving).
- **Settings:** light/dark mode, language (English/Dutch), effort unit (RIR/RPE), timezone
  (detected automatically at login).

### 3. Knowledge base
Exercise library with filtering and sorting. Each exercise has: name and synonyms; primary and
secondary muscle groups; equipment; form explanation; tips and warnings; variations (e.g. a
resistance band for pull-ups); related alternatives for the same or similar muscles, which open
that exercise. Every fact must come from reputable, scientific sources and carry a citation. It
replaces the hand-added version 1 exercises, which may then be deleted. The owner starts using
the app once this exists.

### 4. Public access
Make the app publicly reachable on the owner's own domain (not via Cloudflare Tunnel). Separate
decision later; Tailscale only until then.

### 5. Improve backups
Look into and improve backup capabilities beyond storing them on this PC: off-machine or
off-site copies, encryption, automated restore tests. (Version 1 keeps 14 days of daily backups
in `D:\vektor-backup` and checks restores in CI.)

### 6. Reach the tailnet address from this PC
This PC can't open `https://vektor.<tailnet>.ts.net`: Windows refuses the outgoing connection
to the node before it leaves the machine. Other devices (the iPhone) are not affected; on this
PC the app is at http://127.0.0.1:3080. Cause unknown. Not the `codex_sandbox_offline_block_*`
firewall rules, which apply only to the separate `CodexSandboxOffline` account.
