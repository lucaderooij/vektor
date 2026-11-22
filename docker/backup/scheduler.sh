#!/bin/sh
# Daily backups that survive a sleeping PC: on start-up and then every hour, back up when
#   - there is no backup yet, or the newest is older than 24 hours (catch-up), or
#   - it is past today's backup hour ($BACKUP_HOUR, local time in $TZ) and none exists for today.
# "scheduler.sh --once" checks once and exits (used by the automated checks).
set -eu

dir="${BACKUP_DIR:-/backups}"
hour="${BACKUP_HOUR:-3}"

needs_backup() {
  newest="$(ls -1 "$dir"/vektor-*.dump 2>/dev/null | sort | tail -n 1)"
  [ -z "$newest" ] && return 0
  [ -n "$(find "$newest" -mmin +1440)" ] && return 0
  today="$(date +%Y%m%d)"
  if [ "$(date +%H | sed 's/^0//')" -ge "$hour" ] &&
    ! ls "$dir"/vektor-"$today"-*.dump >/dev/null 2>&1; then
    return 0
  fi
  return 1
}

check() {
  if needs_backup; then
    backup.sh || echo "Backup failed; trying again within the hour." >&2
  fi
}

if [ "${1:-}" = "--once" ]; then
  check
  exit 0
fi

echo "Backup scheduler: daily after ${hour}:00 ($TZ), catch-up when the newest is over 24 hours old."
while true; do
  check
  sleep 3600
done
