#!/bin/sh
set -eu

if [ $# -ne 1 ]; then
  echo "Usage: sh scripts/restore.sh <backup-file>" >&2
  exit 1
fi

readonly BACKUP_FILE="$1"

production() {
  docker compose --file compose.production.yaml "$@"
}

restart_backend() {
  production start backend
}

if [ ! -r "$BACKUP_FILE" ]; then
  echo "Cannot read $BACKUP_FILE." >&2
  exit 1
fi

production stop backend
trap restart_backend EXIT

production exec -T postgres \
  pg_restore --username=application --dbname=application \
  --clean --if-exists --single-transaction --exit-on-error < "$BACKUP_FILE"

echo "Backup restored from $BACKUP_FILE."
