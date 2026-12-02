# Vektor — Design (version 1 and the foundation for later)

Date: 2026-11-22. Status: approved by the owner on 2026-11-22.

## 1. Intent

Vektor is a self-hosted strength-training logger, used mainly from the owner's phone in the
gym, also on desktop. The owner builds it because (a) free alternatives lock useful features
behind subscriptions and (b) they want full control over features, knowledge and behaviour.
It is for one person now; multiple accounts come later.

The owner will **not start using the app until the exercise knowledge base exists**. Version 1
is therefore the foundation: hosting, data model, the logging flow, history, backups and
validation. Exercises the owner adds by hand in v1 are throwaway and may be deleted when the
knowledge base lands; no real training data exists before then.

## 2. Goals, non-goals, anti-goals

**Version 1 goals (owner's words, made concrete)**
1. Add an exercise (name only).
2. Track and save exercises: start a workout, add exercises, log sets (weight, reps, optional effort).
3. View completed workouts: a list by date, newest first; tap one to see its exercises and sets.
4. Everything persists across closing/reopening the app, restarting the containers and restarting the PC.
5. Fix mistakes: edit or delete a set, remove an exercise from a workout, delete a whole workout
   (deletes ask for confirmation; no undo).
6. Installable PWA, reachable from outside the home network over Tailscale with HTTPS.
7. Nightly database backups to `D:\vektor-backup` (folder created during the backup step).

**Non-goals for v1** (designed for, not built): home tab, planned workouts, routine builder,
workout-session extras (drawings, "last time" stats, planned sets, reordering), progress tab,
charts, PRs, favourites, badges, knowledge base, accounts/login, settings (theme, language,
RIR/RPE unit, timezone), Dutch translation, dark mode, offline saving, per-exercise history,
public internet access, own domain.

**Anti-goals** (would make it a failure even if it works)
- Any paid service or subscription in the stack.
- Third-party analytics, trackers, ads, or telemetry.
- Dependencies on services that cannot be self-hosted.
- Data leaving the owner's machine (other than the owner's own Tailscale tailnet).
- Knowledge presented in the app without a reputable, citable source (applies from the knowledge
  base onward; the only v1 "knowledge" is the RIR↔RPE mapping, cited below).

## 3. Constraints

- **Hosting:** Docker Compose stack on the owner's Windows 11 PC (Docker Desktop, WSL2). The app
  is reachable only while the PC is on and Docker Desktop is running.
- **Remote access:** Tailscale only, until the owner says otherwise — also after accounts are
  added. Cloudflare Tunnel is explicitly rejected. Public access on an own domain is a later,
  separate decision.
- **Tailscale state today:** the PC runs Tailscale; the tailnet has **HTTPS certificates not yet
  enabled** and no serve config. The owner's phone already has Tailscale.
- **Validation (until 2026-12-02; since then Claude runs `scripts/validate.sh` locally and the repo is
  `lucaderooij/vektor`, see CLAUDE.md):** the central Alpacode runner (`[self-hosted, Linux, X64, alpacode-central]`),
  via the reusable workflow pinned at
  `Alpacode-projects/ci-infrastructure/.github/workflows/validate.yml@6a3cedc22d62b122e3a38545b1f91271614033cf`.
  It accepts only `push` and `workflow_dispatch` events by the owner, on private Alpacode-projects
  repos. Linux x64 image with Node 24/npm, Python 3, Git, Docker CLI (dedicated CI daemon), sudo.
  One job at a time, 60-minute limit. `ci/validate.sh` must run the real checks; no silent skips.
  Test containers must be removed when finished. No secrets are passed to the job.
- **Tailnet:** private to the owner, shared with no one. No extra access rules needed while the
  app has no login.
- **Repository:** new private repo in GitHub org `Alpacode-projects` (org is on GitHub Free:
  branch protection and rulesets are not available for private repos, so "only validated code on
  `main`" is a working rule, not an enforced one).
- **Local machine:** Node 24.22.3 installed via fnm (2026-11-22); its install folder is on the
  user PATH (fnm's default-alias junction does not launch from Windows shells). Upgrading Node
  means `fnm install 24` and updating that PATH entry. Git and Docker Desktop are present.
- **Devices:** the owner uses an iPhone 17 (iOS 27.2.1, Safari 27.2). The PWA must work on both
  iPhone and Android, and on desktop browsers.
- **Units:** metric only (kg) in v1. Future 2 adds a metric/imperial setting; weights stay stored in kg.
- **Language:** English in v1; Dutch later. All UI text goes through the translation layer from day one.
- **Tools:** Superpowers workflow (brainstorm → plan → TDD → verification); Impeccable for all
  UI work, starting with `/impeccable init` once the project exists.

## 4. Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | React SPA (Vite) + small Hono API in one container, Postgres alongside | Largest ecosystem for later features (charts, drag-reorder, i18n, accessible primitives); TanStack Query gives a clean path to offline saving; more pieces to wire than an all-in-one framework | **Chosen by owner** |
| B | SvelteKit full-stack | Less code, smaller/faster bundles; smaller ecosystem for the heavy later features; server rendering buys little behind Tailscale | Not chosen |
| — | Next.js | Strengths (SSR/SEO) unused here; PWA support is bolted on | Dropped |
| — | Local-first sync engine | Overkill with good gym signal and a server the owner controls | Dropped |

## 5. Stack (approach A)

Versions are the current releases checked on 2026-11-22; pin exact versions in `package.json`.

| Part | Choice | Reason |
|---|---|---|
| Language | TypeScript 6.0.x | one language; shared types. TS 7 is out but `typescript-eslint` supports only `<6.1` |
| Runtime | Node 24 | matches the CI runner, which `ci/validate.sh` asserts |
| UI | React 19.3 + Vite 8 | ecosystem for later features; fast builds |
| Routing / server state | TanStack Router (file-based) + TanStack Query 5 | type-safe routes; caching and optimistic updates; later offline mutation queue |
| Styling | Tailwind CSS 4 on CSS-variable design tokens | matches Impeccable's token output; dark mode later is a token swap |
| PWA | vite-plugin-pwa 2 (Workbox) | manifest + service worker; app shell opens offline |
| API | Hono 4 on `@hono/node-server` | small, fast; typed RPC client for the UI; serves the built SPA; better-auth integrates later |
| Validation | Zod 4, schemas shared by UI and API | one source of truth for input rules |
| Database | PostgreSQL 18 (`postgres:18.7-alpine`) | timezone-correct date math for weekly stats later, robust concurrency for multiple users later |
| ORM / migrations | Drizzle ORM + drizzle-kit | typed queries; migrations as plain SQL files in Git |
| Auth (later) | better-auth | email + password, persistent sessions, self-hosted, free |
| i18n | i18next + react-i18next | runtime language switch later; English only in v1 |
| Tests | Vitest 5 (unit + API integration on PGlite: real Postgres in WASM, migrations applied); Playwright (end-to-end, phone and desktop viewports, axe accessibility check) | fast, no Docker for unit/API tests; real browser flows |
| Lint / format | ESLint 10 + typescript-eslint + react-hooks plugin; Prettier 3 | what the CI template expects |
| Deploy | Docker Compose: `app`, `db`, `backup`, `tailscale` | self-contained stack with its own `vektor.<tailnet>.ts.net` HTTPS address |

## 6. Architecture

```
phone / desktop browser (on tailnet)
        │ HTTPS  https://vektor.<tailnet>.ts.net
        ▼
[tailscale]  sidecar, TS_HOSTNAME=vektor, serve :443 → http://app:3000
        ▼
[app]  Node 24 · Hono
        ├─ /api/*            JSON API
        └─ /* (static)       built React SPA + service worker, SPA fallback to index.html
        ▼
[db]   Postgres 18, named volume
        ▲
[backup]  nightly pg_dump → bind mount D:\vektor-backup (14-day retention)
```

- **One origin** for UI and API: no CORS, and session cookies work simply when accounts arrive.
- The app container publishes **no ports to the LAN**. Reaching it from the PC itself also goes
  through the Tailscale address (the PC is on the tailnet). Builder may additionally bind
  `127.0.0.1` for local debugging.
- **Migrations run at app start-up**, before the server listens; a failed migration stops the
  container (healthcheck fails) rather than serving a half-migrated database.
- `/api/health` checks database connectivity; used by the Docker healthcheck.
- **Dev and production are separate**: the dev database is a different Compose project and
  volume, so development and tests never touch real data.
- Images are built locally from the repo (no registry). Deploy = on a clean, validated `main`,
  rebuild and restart the stack (`scripts/deploy.sh` refuses anything else and can roll back).
- Secrets (Tailscale auth key, DB password) live in an untracked `.env`; `.env.example` is committed.

### Project structure (single package, organised by feature)

```
vektor/
  src/
    shared/                 # used by both sides: zod schemas, domain types, pure domain logic
      effort.ts             #   RIR ↔ RPE conversion
      ...
    server/
      app.ts                # Hono app factory (takes a db; used by tests with PGlite)
      index.ts              # production entry: run migrations, serve
      db/ schema.ts, client.ts, migrate.ts
      features/
        exercises/  routes.ts, service.ts, *.test.ts
        workouts/   routes.ts, service.ts, *.test.ts
        (later: routines/, progress/, badges/, knowledge/, auth/, settings/)
    client/
      main.tsx, routes/ (TanStack file routes), components/ (shared UI primitives),
      features/ exercises/, workouts/   (later: home/, routines/, progress/, knowledge/, settings/)
      i18n/ en.json (later nl.json)
      styles/ tokens.css
  drizzle/                  # generated SQL migrations
  e2e/                      # Playwright specs
  docker/ Dockerfile, backup/ (script + crontab)
  compose.yaml, compose.dev.yaml
  ci/validate.sh, .github/workflows/validate.yml
  PLAN.md, CLAUDE.md, DESIGN.md (from Impeccable), .env.example
```

A single `package.json` keeps tooling simple; the `shared/` folder gives UI and API one set of
types without workspace overhead. Feature folders let later tabs be added beside existing ones
without restructuring.

## 7. Data model (v1, shaped for later)

All user-owned rows carry `user_id` from day one. In v1 there is no login: a single **owner user**
row is created by migration and the API resolves every request to it. When accounts arrive,
`user_id` comes from the session instead; no table changes needed.

IDs are **UUIDs generated by the client** and accepted on create (idempotent create), so a later
offline queue can retry requests safely. Every table also has `updated_at`, so offline saving
(the first priority after v1) can detect and resolve conflicting edits. Times are `timestamptz`
(UTC) plus the IANA timezone captured on the workout.

| Table | Columns (v1) | Shaped for later |
|---|---|---|
| `users` | id, created_at | email, password hash, settings via better-auth / a settings table |
| `exercises` | id, user_id (nullable), name, source (`custom`), created_at, archived_at | knowledge-base exercises: `user_id` null, `source = library`, plus muscles, equipment, form, tips, alternatives, citations in related tables |
| `workouts` | id, user_id, started_at, ended_at (null = in progress), timezone, created_at | `routine_id` (cleared when the routine is deleted) and `routine_name`, as it was then (Future 6); duration and volume stats |
| `workout_exercises` | id, workout_id, exercise_id, position, created_at | reordering uses `position`; notes |
| `sets` | id, workout_exercise_id, position, weight_kg numeric(6,2) ≥ 0 (numeric(8,4) since Future 2), reps int ≥ 0, rpe numeric(3,1) null, created_at | |
| `planned_sets` (Future 6) | id, user_id, workout_exercise_id, position, weight_kg null, reps ≥ 1, rpe null | the plan a workout started with, copied from its routine |
| `routines` (Future 5) | id, user_id, name (not unique), schedule_kind none/weekdays/interval, schedule_weekdays (ISO 1–7), schedule_interval_days, schedule_start (local date) | exactly the fields of the kind are filled (check) |
| `routine_exercises` (Future 5) | id, user_id, routine_id, exercise_id, position | an exercise in one can't be deleted |
| `routine_sets` (Future 5) | id, user_id, routine_exercise_id, position, weight_kg null, reps ≥ 1, rpe null | null = left open |
| `user_settings` (Future 2) | user_id (PK), weight_unit kg/lb, effort_unit rir/rpe, theme dark/light, language en/nl, timezone (IANA, null = not known; Future 3) | no row = defaults (kg, RIR, dark, English, no timezone) |

Rules:
- Exercise names are unique per user, case-insensitive, trimmed, 1–80 characters.
- `weight_kg` is the **added** load; 0 = bodyweight only. Up to 2 decimals (1.25 kg plates) in v1; 4 decimals since Future 2, so a weight entered in pounds (1 lb = 0.45359237 kg exactly) shows the same number again.
- **Effort:** stored once as RPE on the RIR-based RPE scale (RPE 10 = 0 reps in reserve,
  RPE 9 = 1 RIR, …; half points allowed), so RIR = 10 − RPE. Source: Zourdos et al. (2016),
  *J Strength Cond Res* 30(1):267–275. v1 shows effort as **RIR** with +/− buttons; the later
  RIR/RPE setting only changes display.
- **One in-progress workout per user.** Opening the app while one exists offers to resume it.
- Finishing a workout with no sets asks to discard it instead.
- Deleting a workout cascades to its exercises and sets. Deleting an exercise that is used in a
  workout is refused with a message (they are throwaway; archiving is enough). Unused exercises
  can be deleted.
- Volume (later) = Σ weight_kg × reps.

## 8. API (v1)

JSON over `/api`. Errors use one shape: `{ "error": { "code": "...", "message": "..." } }`
with proper status codes. All input validated with the shared Zod schemas.

- `GET /api/health`
- `GET /api/exercises` · `POST /api/exercises` · `PATCH /api/exercises/:id` · `DELETE /api/exercises/:id`
- Future 9: `PUT` · `DELETE /api/exercises/:id/favourite` (at most 3 per user: 409 `too_many_favourites`); the exercise list says `favourite`, and the workout rows what was lifted (`lifts`)
- `POST /api/workouts` (start) · `GET /api/workouts/active` · `GET /api/workouts/rows` (a short row per completed workout; until 2026-11-25 the paginated `GET /api/workouts?status=completed`) · `GET /api/workouts/:id` (with exercises and sets) · `PATCH /api/workouts/:id` (finish) · `DELETE /api/workouts/:id`
- `POST /api/workouts/:id/exercises` · `DELETE /api/workouts/:id/exercises/:weId`
- `GET /api/workouts/last-times` (per exercise, the sets of the newest completed workout with it) · `PUT /api/workouts/:id/exercise-order` (`{ ids }`; unknown ids ignored, exercises not named keep their place) (Future 4)
- Future 6: `POST /api/workouts` also takes `routine: { id, name }` and `POST /api/workouts/:id/exercises` takes `plannedSets`; workouts answer both, history rows the routine's name
- `GET /api/workouts/recent?from=` (completed workouts since then, whole, oldest first) (Future 7) · `GET /api/workouts/totals` (per completed workout its times, timezone and volume, oldest first) (Future 8)
- `POST /api/workout-exercises/:weId/sets` · `PATCH /api/sets/:id` · `DELETE /api/sets/:id`
- `GET /api/routines` (all, with exercises and planned sets) · `POST /api/routines` · `PATCH /api/routines/:id` (name, schedule) · `DELETE /api/routines/:id` · `POST /api/routines/:id/exercises` · `PATCH /api/routines/:id/exercises/:reId` (its planned sets, whole) · `DELETE /api/routines/:id/exercises/:reId` · `PUT /api/routines/:id/exercise-order` (Future 5)
- `GET /api/settings` · `PATCH /api/settings` (Future 2; partial, upserts, returns all settings; `timezone` from Future 3, a known IANA name, can't be cleared)

Exact route shapes are the builder's call as long as the behaviour above holds.

## 9. Screens (v1)

Mobile-first, works on desktop. Visual design comes from Impeccable (`/impeccable init`,
DESIGN.md); the text below is structure only.

- **App shell:** bottom navigation (side rail on desktop) with two v1 entries, *Workouts* and
  *Exercises*, built so later tabs (Home, Routines, Progress, Knowledge, Settings) slot in.
- **Workouts:** "Start workout" (or "Resume workout" if one is in progress) and the list of
  completed workouts by date, newest first (date, number of exercises and sets).
- **Active workout:** add exercise (search the list, or create a new one inline); per exercise,
  log sets with weight, reps and optional RIR via +/− buttons and direct entry; edit or delete
  any set; remove an exercise; finish or discard the workout.
- **Workout detail:** exercises and sets of a completed workout; edit/delete sets, remove
  exercises, delete the workout.
- **Exercises:** list, add, rename, delete.
- **Settings (Future 2):** units, effort unit, theme and language; see `docs/superpowers/specs/2026-11-22-future-2-settings-design.md`.
- **Automatic timezone (Future 3):** saved quietly from the device on load and when the app returns to the foreground, shown read-only in Settings; see `docs/superpowers/specs/2026-11-23-future-3-timezone-design.md`.
- **Last time and editing (Future 4):** last time's sets on the open exercise, the first set pre-filled from them, exercises reordered, exercises and sets added to a finished workout; see `docs/superpowers/specs/2026-11-23-future-4-workout-session-design.md`.
- **Routines (Future 5):** the second tab: routines by name with their next day; a routine's repeat (none, days of the week, every n days) and exercises with planned sets (weight and effort may be left open); see `docs/superpowers/specs/2026-11-24-future-5-routines-design.md`.
- **Planned workouts (Future 6):** a workout started from a routine, on its screen or from Workouts; the planned exercises listed under a segmented progress bar, each set started from the plan and last time; see `docs/superpowers/specs/2026-11-24-future-6-planned-workouts-design.md`.
- **Home (Future 7):** the first tab and the page the app opens on; see `docs/superpowers/specs/2026-11-24-future-7-home-design.md`.
- **Progress, totals (Future 8):** time spent, completed workouts, volume and average volume per session; a totals page (`/totals`, not in the navigation) chooses the period, saved as a setting, or a date range; see `docs/superpowers/specs/2026-11-24-future-8-totals-design.md`.
- **History (2026-11-24):** replaces *Workouts*: Home lists today's last three workouts, and `/history` (not in the navigation) sorts and filters all; see `docs/superpowers/specs/2026-11-24-history-design.md`.
- Touch targets ≥ 44 px, WCAG 2.2 AA, usable one-handed.
- *(Builder's call:)* +/− steps are 2.5 kg for weight, 1 for reps, 0.5 for RIR; any value can
  also be typed. A new set is pre-filled with the previous set of the same exercise in this
  workout; the first one from last time (Future 4); a planned one from the plan (Future 6).

## 10. PWA behaviour

- Manifest: name "Vektor", standalone display, icons (from the design step), theme colour from tokens.
- Service worker precaches the app shell. **API requests are network-only**; the service worker
  never answers them from a cache.
- **Offline saving (Future 1, built 2026-11-22):** the server data the screens show is saved on
  the device (IndexedDB), and every workout and exercise change is saved first to an outbox on
  the device, then sent to the API in order. Without a connection, or when the PC can't be
  reached, the app opens with its data, logging works as normal, and a notice says how many
  changes are waiting. A change the server refuses on sync is kept and reported until
  dismissed. Renaming and deleting an exercise still need a connection. Details:
  `docs/superpowers/plans/2026-11-22-future-1-offline-saving.md`.
- Updates use a **prompt** ("New version available — reload"), never an automatic reload, so a
  deploy never interrupts a workout in progress.
- **iPhone (Safari/WebKit) specifics:** install is via Share → Add to Home Screen, so the app
  shows a short install hint on iOS instead of relying on an install prompt; `apple-touch-icon`;
  `viewport-fit=cover` with safe-area insets (Dynamic Island, home indicator); `dvh` units
  instead of `100vh`, except for the page height in the installed app (`lvh`, see `app.css`); content
  there rests 40 px below the status bar, clear of the blur iOS 26+ draws, and scrolls into it
  (`--top-inset`); input font size ≥ 16 px so iOS doesn't zoom on focus;
  `inputmode="decimal"` / `"numeric"` for number keyboards.
- **Android (Chrome):** standard install prompt; maskable icon.

## 11. Testing and validation

- **TDD** for all server and domain logic (Superpowers test-driven-development).
- Unit tests: shared domain logic (effort conversion, validation rules).
- API integration tests: the Hono app with a PGlite database, real migrations applied, called
  in-process.
- End-to-end (Playwright): core flows in three projects — **iPhone** (WebKit, iPhone device
  profile), **Android** (Chromium, Pixel device profile) and **desktop** (Chromium) — against the
  production build with a real Postgres container, with an axe accessibility check. Includes a
  "reload mid-workout resumes it" and "completed workout still listed after restart" check.
  Playwright's WebKit is close to, but not identical to, iOS Safari, so steps that touch the PWA
  shell also get a check on the owner's real iPhone; Android is covered by emulation only.
- `ci/validate.sh`: assert Node 24 → `npm ci` → `format:check` → `lint` → `typecheck` → `test` →
  `build` → `npm audit --omit=dev --audit-level=high` → end-to-end tests (Postgres container on
  the CI daemon, removed afterwards) → `docker build` of the app image. Every step required.
- `.github/workflows/validate.yml` from the central template (pinned commit).

### Change flow

- **Bootstrap:** the very first commit (skeleton + workflow) goes straight to `main`, because
  GitHub only allows manual runs of a workflow that already exists on the default branch.
- **After that, one branch per step:** build, local tests and self-review → push the branch → a
  change the owner can see or use: the test version and their check on the iPhone (since
  2026-11-24; CLAUDE.md, "Vektor test first") → start Validate on it
  (`gh workflow run validate.yml --ref <branch>`) → open a pull request with the changelog and the
  validation result → merge (squash) into `main` once validation passes → deploy (not when only
  documents changed) → Validate runs again on `main`.
- **The owner does not review or approve steps.** The builder reviews, validates and merges on
  its own, then moves straight on to the next step. After each step the owner gets a change log
  (also kept in `CHANGELOG.md`): what changed, how to see it, and anything that needs attention.
- The builder stops and waits only when it needs the owner: an action only they can take (e.g.
  Tailscale admin settings, a check on the real iPhone), a decision that changes what gets built,
  or a failure it cannot fix without weakening a check.
- Deploys are only made from a validated `main`: exactly the files of a commit that passed
  Validate (2026-11-23, see `2026-11-23-shorter-feedback-design.md`). The run on `main` follows; a
  failure there is reported and rolled back.
- The test version (`compose.preview.yaml`, `scripts/preview.sh`) may run unvalidated code, with its
  own data, apart from production, on the tailnet only.

## 12. Version 1 steps

Each step ends with a "done when" check and a change log to the owner; the builder then
continues with the next step (see Change flow).

1. **Repository, skeleton and CI.** Private repo `Alpacode-projects/vektor`; Node 24 project with
   Vite + React SPA served by Hono; scripts (dev, build, format, lint, typecheck, test);
   `ci/validate.sh` + `validate.yml`; `/api/health` with a test; a placeholder page.
   *Done when:* the Validate workflow passes on `main`; `npm run dev` shows the page.
2. **Database, data model and Docker stack.** Drizzle schema and first migration (owner user,
   exercises, workouts, workout_exercises, sets); PGlite test harness; Dockerfile; Compose with
   `app` + `db`, healthchecks, migrations on start-up.
   *Done when:* integration tests pass in CI; `docker compose up` serves the app with a healthy
   database; data written through the API survives `docker compose down` / `up`.
3. **Design foundation (Impeccable).** `/impeccable init`; DESIGN.md and tokens; app shell with
   navigation; base components (button, number stepper, list row, dialog); i18n wiring; app icon.
   *Done when:* the shell renders on phone and desktop viewports per DESIGN.md; axe passes.
4. **Remote access and PWA.** Tailscale sidecar with HTTPS serve; manifest, service worker,
   offline shell, update prompt.
   *Done when:* the phone opens `https://vektor.<tailnet>.ts.net`, installs Vektor to the home
   screen, and the installed app opens (showing the offline state) with mobile data off.
5. **Exercises.** API + screen to add, rename, delete exercises.
   *Done when:* tests pass; an exercise added on the phone is still there after closing the app.
6. **Logging a workout.** Start/resume, add exercise (incl. inline create), log/edit/delete sets
   with weight, reps, RIR; remove exercise; finish/discard.
   *Done when:* the end-to-end test logs a full workout on a phone viewport; reloading mid-workout
   resumes it; the owner can log a workout on the phone.
7. **History.** Completed workouts by date; workout detail with edit/delete.
   *Done when:* a completed workout is listed and editable after closing the app and after
   restarting the containers.
8. **Backups.** `backup` service: daily `pg_dump` (custom format) into `D:\vektor-backup`
   (created if missing), 14-day retention; on-demand backup and restore scripts. *(Builder's
   call:)* because the PC may be off or asleep at the scheduled time, the service also runs a
   catch-up backup at start-up and hourly whenever the newest backup is older than 24 hours.
   *Done when:* a backup file appears on schedule and on demand; restoring it into a scratch
   database reproduces the data (automated check).

## 13. Future (kept in mind, not built)

In the owner's priority order:

1. **Offline saving** — log and edit workouts without a connection; changes sync when back
   online (TanStack Query's persisted mutation queue; possible because IDs are client-generated
   and creates are idempotent; `updated_at` for conflicts).
2. **Extra functionality** — home tab, workout-session screen extras, routine builder with
   recurrence, progress tab (stats, PRs + favourites, badges, saved customisable charts),
   accounts (email + password, persistent login, still Tailscale-only), settings (theme,
   language EN/NL, RIR/RPE, timezone).
3. **Knowledge base** — replaces the hand-added exercises; the owner starts using the app once
   it exists. Every fact carries a citation (author, year, title, DOI/URL); content is data in
   the database, not hard-coded text.
4. **Public access** on an own domain (not Cloudflare Tunnel) — separate decision later.
5. **Improve backups** beyond the PC (off-machine/off-site copies, encryption, automated
   restore tests).

## 14. Left to the builder

Exact library minor versions; component library choice for accessible primitives when needed;
route file layout; API route shapes within section 8; Compose details; the backup scheduler
mechanism (own small image based on `postgres:18.7-alpine`, no third-party backup image);
the deploy script's form.
