#!/usr/bin/env bash
# One-time (and re-runnable) setup for the MiniCare demo:
#   1. install dependencies (root, apps/api, apps/web, e2e)
#   2. create .env files from the examples where they are missing
#   3. start Postgres + Keycloak and wait until both are ready
#   4. apply database migrations and load the seed data
# Usage: npm run setup   (from the repo root)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

step() { printf '\n\033[1;36m▶ %s\033[0m\n' "$*"; }
fail() { printf '\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

step "Checking prerequisites"
for cmd in node npm docker curl jq; do
  command -v "$cmd" >/dev/null || fail "'$cmd' is not installed (see README → Prerequisites)."
done
docker compose version >/dev/null 2>&1 || fail "Docker Compose v2 is required ('docker compose')."
docker info >/dev/null 2>&1 || fail "Docker is not running."
echo "node $(node -v), npm $(npm -v), $(docker compose version --short | sed 's/^/compose /')"

step "Creating .env files (existing ones are kept)"
random() { node -e "process.stdout.write(require('crypto').randomBytes(12).toString('hex'))"; }

if [[ ! -f .env ]]; then
  # Local dev credentials: generated per machine, never committed.
  sed -e "s/^POSTGRES_USER=.*/POSTGRES_USER=minicare/" \
      -e "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(random)/" \
      -e "s/^KEYCLOAK_ADMIN_USER=.*/KEYCLOAK_ADMIN_USER=admin/" \
      -e "s/^KEYCLOAK_ADMIN_PASSWORD=.*/KEYCLOAK_ADMIN_PASSWORD=$(random)/" \
      .env.example > .env
  echo "created .env (Keycloak admin login: see KEYCLOAK_ADMIN_USER / KEYCLOAK_ADMIN_PASSWORD in it)"
else
  echo "kept .env"
fi

set -a; source .env; set +a

if [[ ! -f apps/api/.env ]]; then
  db_url="postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:${POSTGRES_PORT:-5432}/${POSTGRES_DB}?schema=public"
  sed -e "s|^DATABASE_URL=.*|DATABASE_URL=${db_url}|" apps/api/.env.example > apps/api/.env
  echo "created apps/api/.env (DATABASE_URL built from .env)"
else
  echo "kept apps/api/.env"
fi

if [[ ! -f apps/web/.env ]]; then
  cp apps/web/.env.example apps/web/.env
  echo "created apps/web/.env"
else
  echo "kept apps/web/.env"
fi

step "Installing dependencies"
npm install --no-audit --no-fund
npm --prefix apps/api install --no-audit --no-fund
npm --prefix apps/web install --no-audit --no-fund
npm --prefix e2e install --no-audit --no-fund
npm --prefix e2e exec -- playwright install chromium

step "Starting Postgres + Keycloak"
docker compose up -d --wait postgres   # --wait: blocks until the healthcheck passes
docker compose up -d keycloak

DISCOVERY="http://localhost:${KEYCLOAK_PORT:-8080}/realms/minicare/.well-known/openid-configuration"
printf 'waiting for Keycloak realm "minicare"'
for _ in $(seq 1 90); do
  if curl -fsS "$DISCOVERY" >/dev/null 2>&1; then printf ' ready\n'; break; fi
  printf '.'; sleep 2
done
curl -fsS "$DISCOVERY" >/dev/null 2>&1 || fail "Keycloak did not become ready. Check: docker compose logs keycloak"

step "Applying migrations and seed data"
( cd apps/api && npx prisma migrate deploy && npm run db:seed )

printf '\n\033[1;32m✔ Setup complete.\033[0m Next: npm run dev, then open http://localhost:5173\n'
