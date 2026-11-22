#!/usr/bin/env bash
# Automated checks for the backup image (design spec, step 8). Called by ci/validate.sh after the
# end-to-end tests, so the source database holds real rows. Expects these variables:
#   BACKUP_IMAGE      the built backup image
#   BACKUP_CONTAINER  name for the container this script starts (and removes)
#   PG_ENV            libpq settings, e.g. "-e PGHOST=… -e PGPORT=… -e PGUSER=… -e PGPASSWORD=… -e PGDATABASE=…"
#   NET_ARGS          docker network arguments for reaching the database
set -euo pipefail

# Git Bash on Windows rewrites arguments that look like paths (/backups/...) before passing them
# to docker.exe; container paths must reach docker unchanged. No effect on Linux.
export MSYS_NO_PATHCONV=1

fail() {
  echo "BACKUP CHECK FAILED: $*" >&2
  exit 1
}

# shellcheck disable=SC2086 # PG_ENV and NET_ARGS are deliberately split into arguments.
docker run -d --name "$BACKUP_CONTAINER" $NET_ARGS $PG_ENV --entrypoint sleep "$BACKUP_IMAGE" 3600 >/dev/null
in_box() { docker exec "$BACKUP_CONTAINER" "$@"; }
count_dumps() { in_box sh -c 'ls -1 /backups/vektor-*.dump 2>/dev/null | wc -l'; }

echo '1. Catch-up: with no backups, the scheduler makes one'
in_box scheduler.sh --once
[[ "$(count_dumps)" == 1 ]] || fail 'no backup after the first scheduler run'

echo '2. A fresh backup exists: the scheduler makes no new one'
in_box scheduler.sh --once
[[ "$(count_dumps)" == 1 ]] || fail 'the scheduler made a second backup while the first was fresh'

echo '3. Retention: 15-day-old dumps go, 13-day-old dumps stay'
in_box sh -c '
  old() { date -d "@$(( $(date +%s) - $1 * 86400 ))" "+%Y-%m-%d %H:%M:%S"; }
  touch /backups/vektor-20000101-000000.dump && touch -d "$(old 15)" /backups/vektor-20000101-000000.dump
  touch /backups/vektor-20000102-000000.dump && touch -d "$(old 13)" /backups/vektor-20000102-000000.dump
'
sleep 1 # a new file name needs a new second
in_box backup.sh
in_box test ! -e /backups/vektor-20000101-000000.dump || fail 'a 15-day-old dump was kept'
in_box test -e /backups/vektor-20000102-000000.dump || fail 'a 13-day-old dump was deleted'
in_box rm /backups/vektor-20000102-000000.dump

echo '4. Restore: the newest dump reproduces every table in a scratch database'
newest="$(in_box sh -c 'ls -1 /backups/vektor-*.dump | sort | tail -n 1')"
in_box verify.sh "$newest"

echo '5. A failing dump leaves no backup behind and fails loudly'
before="$(count_dumps)"
sleep 1
# A database that does not exist fails under any authentication setup (127.0.0.1 is trusted).
if docker exec -e PGDATABASE=no_such_database "$BACKUP_CONTAINER" backup.sh; then
  fail 'backup.sh succeeded against a missing database'
fi
[[ "$(count_dumps)" == "$before" ]] || fail 'a failed backup changed the dumps'
in_box sh -c '! ls /backups/*.partial 2>/dev/null' || fail 'a partial file was left behind'

echo '6. Daily schedule: past the backup hour with only a recent backup from yesterday, back up once'
in_box sh -c 'rm -f /backups/vektor-*.dump
  touch "/backups/vektor-$(date -d "@$(( $(date +%s) - 86400 ))" +%Y%m%d)-230000.dump"'
docker exec -e BACKUP_HOUR=24 "$BACKUP_CONTAINER" scheduler.sh --once # before the hour: nothing
[[ "$(count_dumps)" == 1 ]] || fail 'the scheduler backed up before the daily hour'
docker exec -e BACKUP_HOUR=0 "$BACKUP_CONTAINER" scheduler.sh --once # after it: today's backup
[[ "$(count_dumps)" == 2 ]] || fail 'the scheduler did not make the daily backup'
docker exec -e BACKUP_HOUR=0 "$BACKUP_CONTAINER" scheduler.sh --once # and only once
[[ "$(count_dumps)" == 2 ]] || fail 'the scheduler made a second backup on the same day'

echo 'Backup checks passed.'
