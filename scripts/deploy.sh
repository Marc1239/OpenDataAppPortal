#!/usr/bin/env bash
#
# Server-side deployment: rebuild & restart the production stack.
# The deploy workflow (.github/workflows/deploy.yml) runs this over SSH after
# `git reset --hard origin/main`. Safe to run manually from the repo root.

set -euo pipefail

REPO_DIR="${REPO_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$REPO_DIR"

if [[ ! -f .env ]]; then
  echo "error: $REPO_DIR/.env is missing. Copy .env.example and set secrets." >&2
  exit 1
fi

# Use the Caddy/TLS overlay only when .env sets a domain. IP-only deployments
# (no FRONTEND_DOMAIN in .env) expose 3000/3001 directly and skip
# docker-compose.prod.yml, so Caddy stays out of the stack.
COMPOSE=(docker compose -f docker-compose.yml)
if grep -qE '^FRONTEND_DOMAIN=[^[:space:]]+' .env; then
  COMPOSE+=(-f docker-compose.prod.yml)
  echo "[deploy] domain mode (Caddy overlay)"
else
  echo "[deploy] IP-only mode (no Caddy, ports 3000/3001 exposed)"
fi

# Removes dangling images (untagged leftovers of earlier builds) and the build
# cache. A failed cleanup must not stop the deployment.
free_disk_space() {
  docker image prune -f >/dev/null || echo "warning: could not prune dangling images" >&2
  docker builder prune -af >/dev/null || echo "warning: could not prune the build cache" >&2
  echo "  free space on /: $(df -hP / | awk 'NR==2 {print $4}')"
}

# A build that fails halfway leaves its cache behind. On a full disk the running
# database crashes, so clear the cache on every failure, not only before the next
# run. The old images stay: they are needed to roll back a broken release.
cleanup_on_failure() {
  local status=$?
  if [[ $status -ne 0 ]]; then
    echo "[deploy] failed (exit $status), clearing the build cache" >&2
    docker builder prune -af >/dev/null || echo "warning: could not prune the build cache" >&2
  fi
}
trap cleanup_on_failure EXIT

# During a build the old images, the new images and the build cache are on the
# disk at the same time. On a small server that fills the disk right at the end
# of the build, so clean up first, also after a deployment that failed halfway.
echo "[deploy] freeing disk space before the build"
free_disk_space

# One image at a time, clearing the cache in between: building both at once
# needs the space for both build caches at the same time.
for svc in frontend cms; do
  echo "[deploy] building $svc"
  "${COMPOSE[@]}" build --pull "$svc"
  free_disk_space
done

echo "[deploy] starting/refreshing stack"
"${COMPOSE[@]}" up -d --remove-orphans

# Prints "<state> <health>" for a container, e.g. "running healthy".
# health is "none" when the image defines no HEALTHCHECK; then a running
# container has to be good enough. A missing container prints "missing none".
container_status() {
  docker inspect \
    --format '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' \
    "$1" 2>/dev/null || echo "missing none"
}

# The images' health checks run every 30s, so "healthy" shows up at the
# earliest about 30s after the start.
echo "[deploy] waiting for cms and frontend to report healthy"
for svc in cms frontend; do
  for i in $(seq 1 90); do
    read -r state health <<<"$(container_status "odap_$svc")"
    if [[ "$state" == "running" && ( "$health" == "healthy" || "$health" == "none" ) ]]; then
      echo "  - $svc: $state ($health)"
      break
    fi
    if [[ "$health" == "unhealthy" || $i -eq 90 ]]; then
      echo "error: $svc is not healthy (state: $state, health: $health); waited up to 180s" >&2
      "${COMPOSE[@]}" logs --tail=80 "$svc" >&2 || true
      exit 1
    fi
    sleep 2
  done
done

echo "[deploy] applying category consolidation migration"
docker cp cms/src/scripts/migrate-categories.js odap_mongo:/tmp/migrate-categories.js
docker exec odap_mongo mongosh --quiet opendata /tmp/migrate-categories.js

# Seed the catalog only into an empty database. Re-running it on every deploy
# would re-create apps that editors deleted or renamed in the CMS.
app_count=$(docker exec odap_mongo mongosh --quiet opendata --eval 'db.apps.countDocuments({})' | tr -d '[:space:]')
if [[ "$app_count" == "0" ]]; then
  echo "[deploy] empty catalog: importing seed entries into CMS"
  "${COMPOSE[@]}" run --rm cms node_modules/.bin/tsx src/scripts/seed.ts --scope=catalog
else
  echo "[deploy] catalog has $app_count apps, skipping seed (import new entries manually: docker compose run --rm cms node_modules/.bin/tsx src/scripts/seed.ts --scope=catalog)"
fi

# The old images are unused now, and the build cache is not kept for the next
# deployment: on the server the disk space matters more than a faster build.
echo "[deploy] freeing disk space after the deployment"
free_disk_space

echo "[deploy] done"
