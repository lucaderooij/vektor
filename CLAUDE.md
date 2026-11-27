# Vektor

Self-hosted strength-training PWA for its owner (multiple accounts later). Used mainly on an
iPhone in the gym; must also work on Android and desktop. Runs as a Docker Compose stack on the
owner's Windows PC and is reached over Tailscale.

- Design: [docs/superpowers/specs/2026-11-22-vektor-design.md](docs/superpowers/specs/2026-11-22-vektor-design.md)
- Roadmap and progress: [PLAN.md](PLAN.md) · change history: `CHANGELOG.md`

## Stack

TypeScript 6 · Node 24 · React 19 + Vite · TanStack Router + Query · Tailwind CSS 4 on design
tokens · vite-plugin-pwa · Hono API (serves the app too, one origin) · Zod schemas shared by UI
and API · PostgreSQL 18 + Drizzle · Vitest + PGlite · Playwright (iPhone/WebKit,
Android/Chromium, desktop) · ESLint + Prettier · Docker Compose (`app`, `db`, `backup`,
`tailscale`). Later: better-auth.

## Owner's rules

- No paid services; no third-party analytics, trackers, ads or telemetry; nothing that can't be
  self-hosted. Data stays on the owner's machine and tailnet.
- All knowledge shown in the app must be based on reputable scientific sources and carry a
  citation.
- Cited information is checked every year: is it still valid, has a newer study improved on the
  source, or has it been disproven (decided 2026-11-26). Every source is in the citation register with
  what it supports, where, its DOI and its last check; a test fails when a shown source is missing or
  its check is over 13 months old. A local scheduled task starts the review on 26 November: retractions
  and corrections via Crossref (DOIs only), newer reviews, meta-analyses and position stands, citing
  papers that contradict or improve on it; a verdict per source (valid, improved on, disproven) in a
  report to the owner. A change to what the app shows waits for the owner's approval.
- Remote access is Tailscale only, also after accounts exist, until the owner says otherwise.
  Do not use Cloudflare Tunnel. Public access on an own domain is a later decision.
- Weights are stored in metric (kg). The user can show them in metric or imperial (a setting,
  decided 2026-11-22). The UI is English or Dutch (a setting); every user-facing string goes
  through i18n, and every feature adds its Dutch strings too (`nl.json`, checked by a test).
- The device timezone is detected quietly on every app load and saved when it changes
  (decided 2026-11-22).
- In the installed iPhone app nothing rests in the area iOS blurs at the top of the screen; while
  scrolling, content may go into it. No plain band there (decided 2026-11-23).
- Notices never move the page: the connection status (offline, unreachable, syncing) is in the
  title row, every other notice in a bar at the bottom (decided 2026-11-23).
- Every pop-up (dialog) is in the middle of the screen. Only the on-screen keyboard moves it: up, as
  far as it must, following the keyboard that is there and never a fixed position, and without a jerk:
  nothing goes against what iOS moves itself (decided 2026-11-25).
- Explaining information (what a figure or a choice means, with its source) is never shown outright:
  it is behind a small i beside what it explains, pressed to show it (`InfoButton`; decided
  2026-11-25). This holds for all future explanations.
- The body profile's sex is female, male or not stated; anything that needs a sex is hidden while it is
  not stated (decided 2026-11-26).
- The knowledge base's exercises are knowledge for every user and not editable. Anything about the
  user's own body or use of an exercise (such as their bodyweight share) is saved per user and
  exercise, apart from the exercise, so it survives the knowledge base (decided 2026-11-27).
- Backups go to `D:\vektor-backup`.
- Brand colours are purple and orange. The design is minimalistic, modern and high-end
  (restrained radii, hairlines, generous space; no hand-drawn or sketched elements). The visual
  world is a doujin event circle catalogue's structure rendered that way (decided 2026-11-22;
  see PRODUCT.md and DESIGN.md).
- Future priority order: offline saving → extra functionality → knowledge base → badge designs
  (decided 2026-11-25) → accounts (after the knowledge base, decided 2026-11-27) → public access →
  improving backups.
- When the owner makes a decision that should apply going forward, add it to this file.

## Conventions

- Code is organised by feature: `src/server/features/<name>/`, `src/client/features/<name>/`;
  shared schemas, types and pure domain logic in `src/shared/`.
- Every user-owned row has `user_id`. IDs are client-generated UUIDs and creates are
  idempotent. Times are `timestamptz` plus the workout's IANA timezone. Every table has
  `updated_at`.
- Effort is stored as RPE (RIR = 10 − RPE, Zourdos et al. 2016) and shown as RIR for now.
- Pin exact dependency versions. Secrets only in an untracked `.env`; keep `.env.example`
  current.
- Mobile first: touch targets ≥ 44 px, WCAG 2.2 AA, iOS safe areas, inputs ≥ 16 px.

## Commands (available from step 1)

- `npm run dev` — app with live reload
- `npm test` — unit and API tests (Vitest, PGlite)
- `npm run test:e2e` — Playwright end-to-end tests
- `npm run lint` · `npm run typecheck` · `npm run format:check` · `npm run build`
- `bash ci/validate.sh` — the full validation the CI runner runs
- `bash scripts/deploy.sh` — deploy production (`--check`, `--rollback`); it refuses anything but a
  validated, clean `main`
- `bash scripts/preview.sh` — the test version ("Vektor test"), from what is checked out

## How we work

- **Superpowers:** brainstorming before any new feature or behaviour change → writing-plans (a
  detailed plan per step in `docs/superpowers/plans/`) → test-driven development while building
  → verification-before-completion before calling anything done.
- **Impeccable** for all UI work: `/impeccable init` once (step 3), then follow `DESIGN.md` for
  every screen. DESIGN.md is a short map (compacted 2026-11-22); each section's full text is in
  `.impeccable/design-full.md`. Change the design record there and in the map together.
- **Change flow:** one branch per step → build and the full local tests → self-review the diff →
  push → **visible change: "Vektor test" and the owner's check** (next point) → record the passed
  check in PLAN.md and CHANGELOG.md on the same branch → `gh workflow run validate.yml --ref
  <branch>` → pull request with the change log and validation result → squash-merge into `main`
  when validation passes → deploy. The owner does not review or approve steps, apart from
  that check.
- **Vektor test first (decided 2026-11-24):** every change the owner can see or use goes to the test
  version (`bash scripts/preview.sh`, `https://vektor.<tailnet>.ts.net:8443`, installed as "Vektor
  test") with the steps to check, and waits for their check **before** Validate, merge and deploy;
  one validation at the end. When in doubt it is visible. Not visible: tests, CI, scripts, backups,
  documents, and server changes nothing on the screen depends on; those skip this point. After a
  passed check only such things may still change; anything visible goes there again. It may run
  unvalidated code; it has its own throwaway data and must never reach production (rules at the top
  of `compose.preview.yaml`, checked by `deployment.test.ts`).
- **Deploying (decided 2026-11-23):** the owner gave a standing yes: deploy every validated, merged
  change with `scripts/deploy.sh` without asking again, and report it. A change of only documents is
  merged but not deployed: the app would be the same, and `--rollback` would no longer return to the
  version before it. Validated means: `main` has exactly the files of a commit that passed Validate
  (the merged branch); don't wait for the run on `main`, but watch it, and when it fails tell the
  owner and roll back. Still ask first when a change could lose data or couldn't be rolled back.
- **Locally the end-to-end tests run the three devices side by side** on new databases (4.5 minutes
  for 306 tests on 2026-11-24); CI runs them one after another.
- **After each step:** tick it in PLAN.md, add a change log to `CHANGELOG.md` and send it to the
  owner (what changed, how to see it, what needs attention), then continue with the next step.
- **Stop and ask only when** the owner must act (e.g. Tailscale admin, a check on the real
  iPhone), a decision changes what gets built, or a failure can't be fixed without weakening a
  check.
- Never skip, weaken or bypass validation or security checks, and never claim success when a
  check fails.

## CI

Central Alpacode runner `[self-hosted, Linux, X64, alpacode-central]` via the reusable workflow
pinned in `.github/workflows/validate.yml`. It runs only on `push` to `main` and on
`workflow_dispatch` by the owner. `ci/validate.sh` holds the real checks and must remove any
containers it starts. Every long step runs under a time limit and each run first removes
`vektor-ci-*` leftovers of an earlier run (helpers in `ci/lib.sh`, checked by `ci/lib-check.sh`);
a new long step gets a limit too. The image's build step also ends itself (15 min, in the
`Dockerfile`), and a run stops at once when an earlier run's build is still running in the CI
daemon; then the owner restarts the daemon (`alpacode-ci-docker-1`), and the runner if it stopped
with it. Never modify the central infrastructure. `npm run lint` lints in two passes (`src/client`, then the
rest): the runner's container has 2 GB, Node's heap about 1 GB, and a single typed-lint pass of the whole
repository outgrew it on 2026-11-27. Together the two passes lint exactly what `eslint .` does; keep it so. The org is on GitHub Free, so
branch protection isn't available for private repos: keeping `main` validated is our rule.

## Local environment

Windows 11 with Docker Desktop. Node 24 is installed via fnm, and Node's version folder is on
the user PATH, because fnm's default-alias junction doesn't start from Windows shells. When
upgrading Node (`fnm install 24`), update that PATH entry.
