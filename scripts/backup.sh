#!/usr/bin/env bash
#
# Backs up the Mongo database and the uploaded media, checks both archives and
# then removes backups older than KEEP_DAYS. Meant to run daily via cron, see
# "Backups" in the README. Old backups are only removed after a good new one.

set -euo pipefail
umask 077 # the dump contains user accounts and password hashes

BACKUP_DIR="${BACKUP_DIR:-/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"

if ! [[ "$KEEP_DAYS" =~ ^[1-9][0-9]*$ ]]; then
  echo "error: KEEP_DAYS must be a positive number, got '$KEEP_DAYS'" >&2
  exit 1
fi

stamp="$(date +%F-%H%M)"
mongo_file="$BACKUP_DIR/mongo-$stamp.gz"
media_file="$BACKUP_DIR/media-$stamp.tgz"

mkdir -p "$BACKUP_DIR"

# Write to *.partial first, so an aborted run never looks like a valid backup.
on_exit() {
  local status=$?
  rm -f -- "$mongo_file.partial" "$media_file.partial"
  if [[ $status -ne 0 ]]; then
    echo "[backup] FAILED (exit $status), existing backups were kept" >&2
  fi
}
trap on_exit EXIT

echo "[backup] dumping database"
docker exec odap_mongo mongodump --quiet --archive --gzip > "$mongo_file.partial"

echo "[backup] archiving media"
docker exec odap_cms tar czf - -C /app/media . > "$media_file.partial"

echo "[backup] checking archives"
gzip -t "$mongo_file.partial"
docker exec -i odap_mongo mongorestore --quiet --archive --gzip --dryRun < "$mongo_file.partial"
tar tzf "$media_file.partial" > /dev/null

mv -- "$mongo_file.partial" "$mongo_file"
mv -- "$media_file.partial" "$media_file"
echo "[backup] saved $(basename "$mongo_file") ($(du -h "$mongo_file" | cut -f1)), $(basename "$media_file") ($(du -h "$media_file" | cut -f1))"

# An empty catalog points to data loss. Keep the old backups in that case,
# otherwise the last good one would be gone after KEEP_DAYS.
app_count="$(docker exec odap_mongo mongosh --quiet opendata --eval 'db.apps.countDocuments({})' | tr -d '[:space:]')"
if [[ "$app_count" == "0" ]]; then
  echo "[backup] warning: the catalog is empty, not removing old backups" >&2
  exit 0
fi

find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'mongo-*.gz' -o -name 'media-*.tgz' \) \
  -mtime "+$KEEP_DAYS" -print -delete | sed 's/^/[backup] removed /'

echo "[backup] done ($app_count apps, $(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'mongo-*.gz' | wc -l | tr -d ' ') database backups kept)"
