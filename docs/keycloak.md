# Keycloak setup

The whole `minicare` realm is defined as code in [`keycloak/realm-export.json`](../keycloak/realm-export.json). Keycloak imports it automatically on startup (`start-dev --import-realm`), so there is no manual setup in the admin console.

## OIDC endpoints

| What           | Value |
|----------------|-------|
| Issuer (`iss`) | `http://localhost:8080/realms/minicare` |
| Discovery      | `http://localhost:8080/realms/minicare/.well-known/openid-configuration` |
| JWKS           | `http://localhost:8080/realms/minicare/protocol/openid-connect/certs` |
| Authorize      | `http://localhost:8080/realms/minicare/protocol/openid-connect/auth` |
| Token          | `http://localhost:8080/realms/minicare/protocol/openid-connect/token` |
| Logout         | `http://localhost:8080/realms/minicare/protocol/openid-connect/logout` |

Access tokens are RS256-signed JWTs that live for **15 minutes** (`accessTokenLifespan: 900`).

## Realm settings

- `sslRequired: external`: plain HTTP is allowed from localhost and private networks only.
- Self-registration and password reset are off. Users can log in with their username or email.
- SSO session: 30 min idle, 10 h max.

## Roles

Three realm roles, one per persona: `doctor`, `nurse`, `patient`. Keycloak's default composite role `default-roles-minicare` is left as is.

Roles appear in the access token under **`realm_access.roles`**. Keycloak's built-in `roles` client scope adds them, and that scope is a default scope on every MiniCare client. The token also contains `offline_access`, `uma_authorization` and `default-roles-minicare`; the API ignores those.

## Clients: what each one is and why

### `minicare-api`: the resource server, as an audience
The NestJS API never logs anyone in, so every flow on this client is disabled (standard, implicit, direct access and service accounts). It exists only so that tokens can carry **`aud: "minicare-api"`**. The API then rejects any token not issued for it, even a valid one from the same realm. This is the standard defense against token confusion between services.

### `minicare-web`: the React SPA
- **Public client**: code running in a browser cannot keep a secret, so it has none.
- **Authorization Code + PKCE (S256), enforced**: PKCE replaces the client secret. It proves that the party redeeming the code is the one that started the login. Keycloak rejects authorization requests that have no `code_challenge` (`error=invalid_request`, `Missing parameter: code_challenge_method`).
- Implicit flow and the password grant are **disabled**. Both are deprecated by OAuth 2.1 / the OAuth Security BCP.
- Redirect, web origin and post-logout URIs are limited to `http://localhost:5173`.
- **Audience mapper** (`oidc-audience-mapper`): adds `minicare-api` to the access token's `aud`, but not to the ID token.

### `minicare-dev-cli`: DEV ONLY
A public client with only the **Resource Owner Password grant** enabled. It lets us get tokens with `curl` while we build and test the API in Steps 4–6, without a browser. The password grant is removed in OAuth 2.1. **Never use it in production.** It has the same audience mapper as `minicare-web`, so its tokens look the same to the API, apart from `azp`.

```bash
TOKEN=$(scripts/get-token.sh doctor1)        # password defaults to Passw0rd!
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/me
```

## Users

All users are enabled, have a verified email, have no required actions, and use the password **`Passw0rd!`**. Their IDs are fixed, so the Prisma seed can link `Patient.keycloakUserId` to the token's `sub`.

| Username | `sub` (fixed id)                       | Role    | Name           | Email                   |
|----------|----------------------------------------|---------|----------------|-------------------------|
| doctor1  | `11111111-1111-4111-8111-111111111111` | doctor  | Dr. Asha Mehta | doctor1@minicare.local  |
| nurse1   | `22222222-2222-4222-8222-222222222222` | nurse   | Ravi Kulkarni  | nurse1@minicare.local   |
| patient1 | `33333333-3333-4333-8333-333333333331` | patient | Neha Sharma    | patient1@minicare.local |
| patient2 | `33333333-3333-4333-8333-333333333332` | patient | Arjun Verma    | patient2@minicare.local |

`patient2` exists to prove that `patient1` cannot see another patient's data.

## Sample decoded access token (doctor1, via minicare-dev-cli)

Header: `{"alg":"RS256","typ":"JWT","kid":"…"}`

```json
{
  "exp": 1797749072,
  "iat": 1797748172,
  "iss": "http://localhost:8080/realms/minicare",
  "aud": ["minicare-api", "account"],
  "sub": "11111111-1111-4111-8111-111111111111",
  "typ": "Bearer",
  "azp": "minicare-dev-cli",
  "realm_access": {
    "roles": ["doctor", "offline_access", "uma_authorization", "default-roles-minicare"]
  },
  "resource_access": {
    "account": { "roles": ["manage-account", "manage-account-links", "view-profile"] }
  },
  "scope": "profile email",
  "email_verified": true,
  "name": "Dr. Asha Mehta",
  "preferred_username": "doctor1",
  "given_name": "Dr. Asha",
  "family_name": "Mehta",
  "email": "doctor1@minicare.local"
}
```

`account` in `aud` comes from Keycloak's default `account` client roles (`manage-account` etc.). It is harmless: the API only checks that `minicare-api` is present.

To decode a token yourself without external sites:

```bash
scripts/get-token.sh patient1 | jq -R 'split(".")[1] | gsub("-";"+") | gsub("_";"/") | @base64d | fromjson'
```

## Re-importing the realm

Keycloak skips the import if the realm already exists. In dev mode the realm is stored in the container's embedded database, so to pick up changes to `realm-export.json` you recreate the container:

```bash
docker compose up -d --force-recreate keycloak
docker compose logs -f keycloak    # look for: Realm 'minicare' imported
```

This wipes anything changed by hand in the admin console. If you change something in the console that you want to keep, put it in `realm-export.json` too.
