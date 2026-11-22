#!/bin/sh
# One backup: pg_dump (custom format) into $BACKUP_DIR, checked, then old dumps pruned.
# Connection comes from the libpq variables PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE.
set -eu

dir="${BACKUP_DIR:-/backups}"
keep_days="${RETENTION_DAYS:-14}"
mkdir -p "$dir"

# One backup at a time (the scheduler and an on-demand run could overlap).
exec 9>"$dir/.lock"
if ! flock -n 9; then
  echo "Another backup is running; skipping."
  exit 0
fi

final="$dir/vektor-$(date +%Y%m%d-%H%M%S).dump"
partial="$final.partial"
trap 'rm -f "$partial"' EXIT

# Write to a partial file first: a failed or interrupted dump never looks like a backup.
pg_dump --format=custom --no-owner --file="$partial"
pg_restore --list "$partial" >/dev/null
mv "$partial" "$final"
echo "Backup written: $final ($(du -h "$final" | cut -f1))"

# Keep $keep_days days. Runs only after a successful dump, so the newest is never removed.
find "$dir" -maxdepth 1 -name 'vektor-*.dump' -mtime +"$((keep_days - 1))" -print -delete |
  sed 's/^/Deleted old backup: /'
