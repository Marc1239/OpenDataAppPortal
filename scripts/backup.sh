#!/usr/bin/env bash
#
# Backs up the Mongo database and the uploaded media, checks both archives and
# then removes backups older than KEEP_DAYS. Meant to run daily via cron, see
# "Backups" in the README. Old backups are only removed after a good new one.
#
# Both archives of a run share one timestamp. The database archive is published
# last: if mongo-<timestamp>.gz exists, that backup is complete.

set -euo pipefail
umask 077 # the dump contains user accounts and password hashes

BACKUP_DIR="${BACKUP_DIR:-/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"

if ! [[ "$KEEP_DAYS" =~ ^[1-9][0-9]*$ ]]; then
  echo "error: KEEP_DAYS must be a positive number, got '$KEEP_DAYS'" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

# One run at a time, otherwise a manual run could overwrite the files of the
# cron job after they were checked. The lock is released when the script ends.
exec 9> "$BACKUP_DIR/.lock"
if ! flock -n 9; then
  echo "error: another backup is still running" >&2
  exit 1
fi

stamp="$(date +%F-%H%M%S)"
mongo_file="$BACKUP_DIR/mongo-$stamp.gz"
media_file="$BACKUP_DIR/media-$stamp.tgz"
dump_log="$BACKUP_DIR/.mongodump-$stamp.log"
prune_list="$BACKUP_DIR/.prune-$stamp.list"
pruning=false

# Write to *.partial first, so an aborted run never looks like a valid backup.
on_exit() {
  local status=$?
  rm -f -- "$mongo_file.partial" "$media_file.partial" "$dump_log" "$prune_list"
  if [[ $status -ne 0 ]]; then
    if [[ "$pruning" == true ]]; then
      echo "[backup] FAILED (exit $status) while removing old backups; the new backup is complete, removed files are listed above" >&2
    else
      echo "[backup] FAILED (exit $status), no old backup was removed" >&2
    fi
  fi
}
trap on_exit EXIT

echo "[backup] dumping database"
if ! docker exec odap_mongo mongodump --archive --gzip > "$mongo_file.partial" 2> "$dump_log"; then
  tail -n 5 "$dump_log" >&2
  exit 1
fi

echo "[backup] archiving media"
docker exec odap_cms tar czf - -C /app/media . > "$media_file.partial"

echo "[backup] checking archives"
gzip -t "$mongo_file.partial"
docker exec -i odap_mongo mongorestore --quiet --archive --gzip --dryRun < "$mongo_file.partial"
tar tzf "$media_file.partial" > /dev/null

mv -- "$media_file.partial" "$media_file"
mv -- "$mongo_file.partial" "$mongo_file"
echo "[backup] saved $(basename "$mongo_file") ($(du -h "$mongo_file" | cut -f1)), $(basename "$media_file") ($(du -h "$media_file" | cut -f1))"

# An empty catalog points to data loss. Keep the old backups in that case,
# otherwise the last good one would be gone after KEEP_DAYS. The number comes
# from the dump itself, the live database may have changed in the meantime.
app_count="$(sed -nE 's/.*done dumping `?opendata\.apps`? \(([0-9]+) documents?\).*/\1/p' "$dump_log")"
if ! [[ "$app_count" =~ ^[1-9][0-9]*$ ]]; then
  echo "[backup] warning: no apps found in the new dump, not removing old backups" >&2
  exit 0
fi

pruning=true
# Via a file instead of <(find ...), so that an error in find stops the script.
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'mongo-*.gz' -o -name 'media-*.tgz' \) -mtime "+$KEEP_DAYS" -print0 > "$prune_list"
while IFS= read -r -d '' file; do
  rm -- "$file"
  echo "[backup] removed $(basename "$file")"
done < "$prune_list"

echo "[backup] done ($app_count apps, $(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'mongo-*.gz' | wc -l | tr -d ' ') database backups kept)"
