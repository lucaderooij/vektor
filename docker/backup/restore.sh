#!/bin/sh
# Restore a dump into a database: restore.sh <dump file> <database> [--force]
# The target database is dropped and recreated. Restoring into the live database ($PGDATABASE)
# needs --force, and the app must be stopped first (docker compose stop app).
set -eu

dump="${1:?Usage: restore.sh <dump file> <database> [--force]}"
target="${2:?Usage: restore.sh <dump file> <database> [--force]}"
force="${3:-}"

[ -f "$dump" ] || { echo "No such dump: $dump" >&2; exit 2; }
case "$target" in
  *[!a-z0-9_]* | '') echo "Database names may only contain a-z, 0-9 and _." >&2; exit 2 ;;
esac
if [ "$target" = "${PGDATABASE:-vektor}" ] && [ "$force" != "--force" ]; then
  echo "Refusing to overwrite the live database '$target' without --force (stop the app first)." >&2
  exit 2
fi

pg_restore --list "$dump" >/dev/null
# Keep the output to what matters (no "does not exist, skipping" notices).
export PGOPTIONS="-c client_min_messages=warning"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "DROP DATABASE IF EXISTS \"$target\" WITH (FORCE)"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "CREATE DATABASE \"$target\""
pg_restore --no-owner --exit-on-error --dbname="$target" "$dump"
echo "Restored $dump into $target."
