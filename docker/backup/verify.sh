#!/bin/sh
# Restore check: verify.sh <dump file>
# Restores the dump into a scratch database and compares every table with the source database
# ($PGDATABASE): same row count and the same content checksum. The scratch database is dropped.
set -eu

dump="${1:?Usage: verify.sh <dump file>}"
scratch="vektor_restore_check_$$"
trap 'psql -q -d postgres -c "DROP DATABASE IF EXISTS \"$scratch\" WITH (FORCE)" >/dev/null 2>&1 || true' EXIT

restore.sh "$dump" "$scratch" >/dev/null

failed=0
for table in users exercises workouts workout_exercises sets planned_sets \
  routines routine_exercises routine_sets; do
  query="SELECT count(*) || ' ' || coalesce(md5(string_agg(t::text, ',' ORDER BY t.id)), '-') FROM $table t"
  source="$(psql -tA -v ON_ERROR_STOP=1 -c "$query")"
  restored="$(psql -tA -v ON_ERROR_STOP=1 -d "$scratch" -c "$query")"
  if [ "$source" = "$restored" ]; then
    echo "OK   $table: ${source%% *} rows"
  else
    echo "DIFF $table: source $source, restored $restored" >&2
    failed=1
  fi
done

[ "$failed" -eq 0 ] || { echo "Restore check failed for $dump." >&2; exit 1; }
echo "Restore check passed for $dump."
