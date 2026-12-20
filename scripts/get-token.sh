#!/usr/bin/env bash
# DEV ONLY: print an access token for a MiniCare persona via the minicare-dev-cli
# client (Resource Owner Password grant — deprecated in OAuth 2.1, never use in production).
#
# Usage:   scripts/get-token.sh <username> [password]
# Example: TOKEN=$(scripts/get-token.sh doctor1)
#          curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/me
#
# Override KEYCLOAK_URL / REALM / CLIENT_ID with env vars if needed.
set -euo pipefail

USERNAME="${1:?usage: $0 <username> [password]}"
PASSWORD="${2:-Passw0rd!}"
KEYCLOAK_URL="${KEYCLOAK_URL:-http://localhost:8080}"
REALM="${REALM:-minicare}"
CLIENT_ID="${CLIENT_ID:-minicare-dev-cli}"

response=$(curl -sS -X POST "${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/token" \
  --data-urlencode "grant_type=password" \
  --data-urlencode "client_id=${CLIENT_ID}" \
  --data-urlencode "username=${USERNAME}" \
  --data-urlencode "password=${PASSWORD}")

token=$(printf '%s' "$response" | jq -r '.access_token // empty')
if [[ -z "$token" ]]; then
  echo "Failed to get token for '${USERNAME}': ${response}" >&2
  exit 1
fi
printf '%s\n' "$token"
