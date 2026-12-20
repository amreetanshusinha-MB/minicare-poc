#!/usr/bin/env bash
# Preflight before a demo: is every MiniCare service up?
# Prints ✅/❌ per service with a hint, and exits 1 if anything is down.
# Usage: scripts/check-demo.sh   (or: npm run check)
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

KEYCLOAK_URL="${KEYCLOAK_URL:-http://localhost:8080}"
API_URL="${API_URL:-http://localhost:3000/api}"
WEB_URL="${WEB_URL:-http://localhost:5173}"
failures=0

ok()  { printf '✅ %-10s %s\n' "$1" "$2"; }
bad() { printf '❌ %-10s %s\n   ↳ fix: %s\n' "$1" "$2" "$3"; failures=$((failures + 1)); }

# 1. Postgres (inside its container, so no local psql is needed)
if docker compose exec -T postgres sh -c 'pg_isready -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"' >/dev/null 2>&1; then
  ok Postgres "accepting connections on localhost:5432"
else
  bad Postgres "not reachable" "docker compose up -d   (then: docker compose ps)"
fi

# 2. Keycloak: realm discovery document with the expected issuer
issuer=$(curl -fsS --max-time 5 "$KEYCLOAK_URL/realms/minicare/.well-known/openid-configuration" 2>/dev/null | jq -r '.issuer // empty' 2>/dev/null)
if [[ "$issuer" == "$KEYCLOAK_URL/realms/minicare" ]]; then
  ok Keycloak "realm discovery OK (issuer $issuer)"
else
  bad Keycloak "realm 'minicare' discovery failed" "docker compose up -d keycloak; it needs ~20 s to start (docker compose logs -f keycloak)"
fi

# 3. API health (also proves the API can reach the database)
health=$(curl -sS --max-time 5 "$API_URL/health" 2>/dev/null)
if [[ "$(jq -r '.status // empty' <<<"$health" 2>/dev/null)" == "ok" ]]; then
  ok API "$API_URL/health → $health"
elif [[ -n "$health" ]]; then
  bad API "running but unhealthy: $health" "check Postgres above and DATABASE_URL in apps/api/.env"
else
  bad API "not reachable at $API_URL" "npm run dev   (or: npm --prefix apps/api run start:dev)"
fi

# 4. Web app (port 5173 is fixed: it is the redirect URI registered in Keycloak)
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$WEB_URL/" 2>/dev/null)
if [[ "$code" == "200" ]]; then
  ok Web "$WEB_URL → 200"
else
  bad Web "not reachable at $WEB_URL (HTTP ${code:-none})" "npm run dev   (or: npm --prefix apps/web run dev); port 5173 must be free"
fi

echo
if (( failures == 0 )); then
  echo "All services are up. Open $WEB_URL"
else
  echo "$failures service(s) down: see the hints above."
  exit 1
fi
