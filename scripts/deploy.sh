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

echo "[deploy] building images"
"${COMPOSE[@]}" build --pull

echo "[deploy] starting/refreshing stack"
"${COMPOSE[@]}" up -d --remove-orphans

echo "[deploy] waiting for cms and frontend to report healthy"
for svc in cms frontend; do
  for i in $(seq 1 30); do
    state=$("${COMPOSE[@]}" ps --format '{{.Service}} {{.State}}' | awk -v s="$svc" '$1==s{print $2}')
    if [[ "$state" == "running" ]]; then
      echo "  - $svc: running"
      break
    fi
    if [[ $i -eq 30 ]]; then
      echo "error: $svc did not reach 'running' within 60s" >&2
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

echo "[deploy] pruning dangling images"
docker image prune -f >/dev/null

echo "[deploy] done"
