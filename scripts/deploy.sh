#!/usr/bin/env bash
# Deploys the API and the admin dashboard on the VPS.
#
#   IMAGE_TAG=<sha> deploy.sh   pull the images GitHub Actions built (what deploy.yml does)
#   deploy.sh                   build them here: only for when the registry cannot be used
#   deploy.sh rollback          go back to the version that ran before the last deploy
#
# While the API restarts, a standby copy of the new version answers instead of it. A new version whose
# standby copy does not answer never touches the running one.
#
# A version that does not answer is replaced by the previous one. Migrations are NOT undone, so a
# migration must work with the version before it too.
set -euo pipefail

APP_DIR="/opt/ai-budget"
COMPOSE_FILE="docker-compose.prod.yml"
ENV_FILE=".env.production"

if docker compose version &>/dev/null; then
  DC="docker compose"
else
  DC="docker-compose"
fi

cd "$APP_DIR"

REGISTRY="${REGISTRY:-ghcr.io/micode-ai}"
IMAGE_TAG="${IMAGE_TAG:-}"
APPS=(api admin)

compose() { $DC -f "$COMPOSE_FILE" --env-file "$ENV_FILE" "$@"; }

# Asks from inside the container, so the proxy and DNS play no part in the answer.
answers() {
  local url="http://127.0.0.1:3000/api/v1/health"
  [[ "$1" == "admin" ]] && url="http://127.0.0.1:3001/"
  docker exec "${2:-budget-$1-prod}" node -e \
    "require('http').get('$url', r => process.exit(r.statusCode < 400 ? 0 : 1)).on('error', () => process.exit(1))" \
    >/dev/null 2>&1
}

wait_until_up() {
  local i app
  for app in "${APPS[@]}"; do
    for i in $(seq 1 "${UP_ATTEMPTS:-40}"); do
      if answers "$app"; then echo "$app answers (attempt $i)."; break; fi
      if [[ $i -eq "${UP_ATTEMPTS:-40}" ]]; then echo "ERROR: $app does not answer" >&2; return 1; fi
      sleep "${UP_PAUSE:-3}"
    done
  done
}

STANDBY="budget-api-standby"
# nginx asks Docker for the addresses of the API every 30 seconds.
SWITCH_PAUSE="${SWITCH_PAUSE:-35}"

# A second API next to the running one, under the same network name. No crons and no Telegram bot in
# it: see apps/api/src/common/standby.ts.
start_standby() {
  local i
  docker rm -f "$STANDBY" >/dev/null 2>&1 || true
  compose run -d --no-deps --use-aliases --name "$STANDBY" -e API_STANDBY=true api >/dev/null || return 1
  for i in $(seq 1 "${UP_ATTEMPTS:-40}"); do
    if answers api "$STANDBY"; then echo "The standby copy answers (attempt $i)."; sleep "$SWITCH_PAUSE"; return 0; fi
    sleep "${UP_PAUSE:-3}"
  done
  docker logs --tail 100 "$STANDBY" || true
  return 1
}

stop_standby() {
  docker stop -t 20 "$STANDBY" >/dev/null 2>&1 || true
  docker rm -f "$STANDBY" >/dev/null 2>&1 || true
}

start_apps() { compose up -d --no-build --force-recreate "${APPS[@]}"; }

rollback() {
  local app
  for app in "${APPS[@]}"; do
    if ! docker image inspect "ai-budget-$app:previous" >/dev/null 2>&1; then
      echo "ERROR: no previous image of $app, nothing to go back to" >&2
      return 1
    fi
  done
  for app in "${APPS[@]}"; do docker tag "ai-budget-$app:previous" "ai-budget-$app:latest"; done
  start_apps
  wait_until_up
}

if [[ "${1:-}" == "rollback" ]]; then
  echo "=== Going back to the previous version ==="
  rollback
  exit 0
fi

# Inbound e-mail container (ABA-644). It sits behind the `inbound-mail` compose profile, so the
# regular deploy never starts it and host port 25 stays closed. It is built/started here ONLY
# when .env.production carries INBOUND_MAIL_CONTAINER=true (set by hand per docs/ops/inbound-mail.md).
inbound_mail_enabled() {
  local v
  v="$(grep -E '^INBOUND_MAIL_CONTAINER=' "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"'"'"' \r' || true)"
  [[ "$v" == "true" ]]
}

if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: $ENV_FILE not found in $APP_DIR" >&2
  exit 1
fi
if ! grep -q "POSTGRES_PASSWORD=" "$ENV_FILE" || grep -q "POSTGRES_PASSWORD=$" "$ENV_FILE"; then
  echo "ERROR: POSTGRES_PASSWORD is not set in $ENV_FILE" >&2
  exit 1
fi

echo "=== Pulling latest code ==="
git fetch origin
# The commit the images were built from, not whatever was pushed since.
git reset --hard "${IMAGE_TAG:-origin/development}"

echo "=== Cleaning up stale containers ==="
docker container prune -f 2>/dev/null || true

echo "=== Remembering the running version ==="
RUNNING=()
for app in "${APPS[@]}"; do
  # Only a version that answers is worth going back to.
  if answers "$app"; then
    RUNNING+=("$(docker inspect --format '{{.Image}}' "budget-$app-prod")")
  else
    echo "WARNING: $app does not answer now, the earlier 'previous' images are kept"
  fi
done

if [[ -n "$IMAGE_TAG" ]]; then
  echo "=== Pulling images $IMAGE_TAG ==="
  for app in api admin migrator; do docker pull -q "$REGISTRY/ai-budget-$app:$IMAGE_TAG"; done
  docker tag "$REGISTRY/ai-budget-migrator:$IMAGE_TAG" ai-budget-migrator:latest
else
  echo "=== Building containers ==="
  compose --profile migrate build api admin migrator
fi
if inbound_mail_enabled; then
  echo "=== Building inbound-mail (INBOUND_MAIL_CONTAINER=true) ==="
  $DC -f "$COMPOSE_FILE" --env-file "$ENV_FILE" --profile inbound-mail build inbound-mail
fi

echo "=== Starting infrastructure ==="
$DC -f "$COMPOSE_FILE" --env-file "$ENV_FILE" up -d postgres redis

echo "Waiting for postgres to be healthy..."
for i in $(seq 1 30); do
  status=$($DC -f "$COMPOSE_FILE" --env-file "$ENV_FILE" ps -q postgres | xargs docker inspect --format='{{.State.Health.Status}}' 2>/dev/null || echo "starting")
  if [[ "$status" == "healthy" ]]; then
    echo "Postgres is healthy."
    break
  fi
  if [[ $i -eq 30 ]]; then
    echo "ERROR: Postgres did not become healthy in time" >&2
    $DC -f "$COMPOSE_FILE" --env-file "$ENV_FILE" logs postgres
    exit 1
  fi
  echo "  ($i/30) postgres status: $status — waiting 3s..."
  sleep 3
done

echo "=== Running database migrations ==="
$DC -f "$COMPOSE_FILE" --env-file "$ENV_FILE" --profile migrate run --rm migrator

echo "=== Starting application services ==="
if [[ -n "$IMAGE_TAG" ]]; then
  # After the migrations: when one fails, `latest` still names the running version.
  for app in "${APPS[@]}"; do docker tag "$REGISTRY/ai-budget-$app:$IMAGE_TAG" "ai-budget-$app:latest"; done
  # Drops the registry names only; the images stay under their local ones.
  for app in api admin migrator; do docker rmi "$REGISTRY/ai-budget-$app:$IMAGE_TAG" >/dev/null || true; done
fi

# Only next to a version that answers: otherwise there is nothing to protect.
if [[ ${#RUNNING[@]} -eq ${#APPS[@]} ]]; then
  echo "=== Starting the standby copy ==="
  trap stop_standby EXIT
  if ! start_standby; then
    # `latest` is what a restart of the server would start.
    for i in "${!APPS[@]}"; do docker tag "${RUNNING[$i]}" "ai-budget-${APPS[$i]}:latest"; done
    echo "ERROR: the new version does not answer, the running one was not touched" >&2
    exit 1
  fi
fi

# A deploy that changes neither app leaves `previous` alone: otherwise it would name the version that
# is being started. The two are kept as a pair, so a rollback never mixes versions.
CHANGED=""
for i in "${!APPS[@]}"; do
  if [[ "$(docker image inspect --format '{{.Id}}' "ai-budget-${APPS[$i]}:latest")" != "${RUNNING[$i]:-}" ]]; then CHANGED=1; fi
done
if [[ -n "$CHANGED" && ${#RUNNING[@]} -eq ${#APPS[@]} ]]; then
  for i in "${!APPS[@]}"; do docker tag "${RUNNING[$i]}" "ai-budget-${APPS[$i]}:previous"; done
fi

if ! start_apps || ! wait_until_up; then
  docker logs --tail 100 budget-api-prod || true
  if [[ -z "$CHANGED" ]]; then
    echo "ERROR: the same version as before does not answer any more: look at the settings, not the code" >&2
    exit 1
  fi
  echo "=== The new version does not answer, going back ===" >&2
  if rollback; then
    echo "ERROR: deploy failed, the previous version is running again" >&2
  else
    echo "ERROR: deploy failed AND the previous version did not start" >&2
  fi
  exit 1
fi

if [[ ${#RUNNING[@]} -eq ${#APPS[@]} ]]; then
  # The API may have a new address: nginx has to learn it before the standby copy goes.
  sleep "$SWITCH_PAUSE"
  stop_standby
fi

# No --force-recreate: compose recreates it only when its image or config changed, so an
# unrelated deploy does not drop in-flight SMTP sessions (senders would just retry, but why).
if inbound_mail_enabled; then
  echo "=== Starting inbound-mail ==="
  $DC -f "$COMPOSE_FILE" --env-file "$ENV_FILE" --profile inbound-mail up -d inbound-mail
else
  echo "inbound-mail not enabled (INBOUND_MAIL_CONTAINER != true) - port 25 stays closed."
fi

echo "=== Connecting shared nginx to budget network ==="
if docker ps -q -f name=accounting-nginx | grep -q .; then
  docker network connect ai-budget_budget-network accounting-nginx 2>/dev/null || true
  docker exec accounting-nginx nginx -s reload 2>/dev/null || true
  echo "accounting-nginx connected and reloaded."
else
  echo "WARNING: accounting-nginx not found."
fi

echo "=== Health checks ==="
$DC -f "$COMPOSE_FILE" --env-file "$ENV_FILE" ps

echo "=== Cleaning up old images and build cache ==="
docker image prune -f
# Build cache accumulates several GB per deploy (images are built on the VPS)
# and was the main cause of the disk filling to 89% (ABA-165). Prune it each deploy.
docker builder prune -af

echo "=== Deployment complete ==="
