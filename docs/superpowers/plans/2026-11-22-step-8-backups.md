# Step 8 — Backups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `backup` service that writes a `pg_dump` (custom format) into `D:\vektor-backup`
every day, catches up when the newest backup is older than 24 hours, keeps 14 days, and comes
with on-demand backup and restore commands plus an automated restore check.

**Architecture:** An own small image (`docker/backup/Dockerfile`, `FROM postgres:18.7-alpine`,
no third-party backup image) runs `scheduler.sh`: on start-up and then every hour it calls
`backup.sh` when the newest dump is missing or older than 24 hours, or when it is past the daily
backup hour (default 03:00, `Europe/Amsterdam`) and there is no dump from today. `backup.sh`
dumps to a `.partial` file, checks it with `pg_restore --list`, renames it, then deletes dumps
older than 14 days. `restore.sh` restores a dump into a named database. `verify.sh` restores a
dump into a scratch database and compares row counts with the source, then drops the scratch.
The host folder is a bind mount, `${VEKTOR_BACKUP_DIR:-D:/vektor-backup}:/backups`.

**Spec:** [docs/superpowers/specs/2026-11-22-vektor-design.md](../specs/2026-11-22-vektor-design.md)
(sections 6, 12 step 8).

## Global Constraints

- No third-party backup image or service; data never leaves the PC.
- A failed dump never replaces or deletes a good one (atomic rename; retention only after success).
- Retention: dumps older than 14 days are deleted; never the newest one.
- Restoring into the production database requires an explicit `--force` and a stopped app.
- `ci/validate.sh` runs the automated restore check and removes every container it starts.

## Tests (CI, `ci/backup-check.sh`, run against the e2e database after the e2e tests)

1. `scheduler.sh --once` with an empty folder makes a backup (catch-up on start-up).
2. Run again right away: no new backup (the newest is fresh).
3. A dump dated 15 days ago is deleted by the next backup; a 13-day-old one is kept.
4. `verify.sh` on the new dump: every table's row count matches the source database.
5. A failing dump (wrong password) leaves no `.dump` file and exits non-zero.

## Review Focus

1. The PC asleep at 03:00: the hourly catch-up makes the backup once it wakes.
2. Two runs at once never interleave (a lock file).
3. File names sort by time and say when they were made (`vektor-20261122-030000.dump`).
4. The restore of a dump made by the same image version works without manual steps.
5. Disk space: 14 daily dumps of a tiny database; the size is logged per backup.
