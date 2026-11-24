# Vektor

Self-hosted strength-training logger (PWA). Private project; see [CLAUDE.md](CLAUDE.md) for the
rules and [PLAN.md](PLAN.md) for the roadmap.

## Develop

Requires Node 24 and Docker Desktop.

```sh
npm install
docker compose -f compose.dev.yaml up -d --wait   # dev + e2e database on 127.0.0.1:5433
npm run dev          # http://localhost:5173 (API on :3001, proxied under /api)
npm test             # unit and API tests (PGlite, no Docker needed)
npm run build        # client to dist/client, server to dist/node
npm run test:e2e     # Playwright against the production build (run `npm run build` first)
npm run db:generate  # after changing src/server/db/schema.ts: write a new migration
bash ci/validate.sh  # everything CI runs
```

`npx playwright install chromium webkit` once before the first end-to-end run.

## Run

From a validated, clean `main`, with `.env` filled in from `.env.example`:

```sh
bash scripts/deploy.sh              # checks, backs up, deploys
bash scripts/deploy.sh --rollback   # the previous version of the app again
bash scripts/preview.sh             # the test version, from what is checked out (any branch)
```

The app is on https://vektor.<tailnet>.ts.net from any device on the tailnet (Tailscale serve, HTTPS),
and on http://127.0.0.1:3080 on this PC (`VEKTOR_LOCAL_PORT`). Migrations run on start-up.
The test version (`compose.preview.yaml`, "Vektor test") is on port 8443 of the same name, with its
own data; see the top of that file. Every visible change is checked there first (CLAUDE.md). The development database is a separate Compose project (`vektor-dev`) and never touches this data.

## Backups

The `backup` service writes a `pg_dump` (custom format) to `D:\vektor-backup` every day after
03:00 (Amsterdam time). It catches up whenever the newest backup is over 24 hours old, because
the PC may be asleep at 03:00, and keeps 14 days of backups. Files are named
`vektor-YYYYMMDD-HHMMSS.dump`. Change the folder with `VEKTOR_BACKUP_DIR` in `.env`.

```powershell
docker compose exec backup backup.sh                                   # back up now
docker compose exec backup verify.sh /backups/vektor-20261122-030000.dump   # check a backup restores (scratch database)
```

Restore a backup into the live database (this replaces all current data):

```powershell
docker compose stop app
docker compose exec backup restore.sh /backups/vektor-20261122-030000.dump vektor --force
docker compose start app
```

CI runs the same scripts on every validation: it backs up, checks the schedule and retention,
and restores into a scratch database, comparing every table.
