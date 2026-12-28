#!/bin/sh
set -eu

if [ $# -ne 1 ]; then
  echo "Usage: sh scripts/backup.sh <backup-file>" >&2
  exit 1
fi

readonly BACKUP_FILE="$1"
readonly INCOMPLETE_BACKUP_FILE="$BACKUP_FILE.incomplete"

umask 077

docker compose --file compose.production.yaml exec -T postgres \
  pg_dump --username=application --format=custom application > "$INCOMPLETE_BACKUP_FILE"

mv "$INCOMPLETE_BACKUP_FILE" "$BACKUP_FILE"
echo "Backup written to $BACKUP_FILE."
