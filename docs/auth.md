# API authentication: the resource server

The NestJS API is an **OAuth 2.0 Resource Server**. It never logs anyone in. It only checks the access tokens that Keycloak issued to our clients. **Every route requires a valid token unless it is marked `@Public()`.** What the caller may do (permissions, ownership) is covered in [authorization.md](authorization.md).

Code: `apps/api/src/auth/`.

## Why `jose` (and not Passport)

- **ESM-native.** The API is an ESM project (NestJS 12), and `jose` is ESM-first with no native dependencies.
- **JWKS handling built in.** `createRemoteJWKSet` fetches Keycloak's public keys, caches them, and refetches when a token carries an unknown `kid`. Key rotation needs no code.
- **Every check is explicit in our code.** One `jwtVerify` call plus three claim checks in `TokenVerifier`. The whole validation chain can be read and unit-tested, with no strategy or plugin layer in between.

## Where the keys come from

The JWKS URL is **derived from the issuer**: `KEYCLOAK_ISSUER + /protocol/openid-connect/certs`. We don't read it from the discovery document at startup because:

- the API starts even if Keycloak is still booting (no startup network call);
- Keycloak's path is stable, and the issuer is already pinned in config;
- `jose` fetches the keys lazily on the first request and reuses the same key set afterwards.

The key set is created **once** (a Nest provider) and shared by all requests.

If the keys cannot be fetched (Keycloak down, timeout, non-200), the API returns **503**, not 401. The token might be perfectly valid, and the client shouldn't throw it away.

## The validation chain

| # | Check | Where | Why it exists |
|---|-------|-------|---------------|
| 1 | Header is exactly `Authorization: Bearer <token>` | guard | Only one way to present credentials. Anything else (Basic, missing token, junk) gets a 401. |
| 2 | **Signature** verifies against Keycloak's JWKS (key chosen by `kid`) | `jwtVerify` | Proves Keycloak issued the token and nobody changed it. Editing a role in the payload breaks the signature. |
| 3 | **Algorithm** is `RS256` only | `jwtVerify` `algorithms` | Blocks `alg: none` and algorithm-confusion attacks (e.g. HS256 "signed" with the public key as a shared secret). |
| 4 | **Issuer** `iss` equals `KEYCLOAK_ISSUER` exactly | `jwtVerify` `issuer` | Tokens from another realm (e.g. `master`) or another IdP are not ours, even if they are validly signed. |
| 5 | **Audience** `aud` contains `minicare-api` | `jwtVerify` `audience` | Ensures the token was minted *for this API*. A token for another service can't be replayed here. Other values (`account`) may also be present. |
| 6 | **Expiry** `exp` (and `nbf`) with 30 s clock tolerance; `exp` and `iat` required | `jwtVerify` | Limits how long a stolen token is useful (15 min here). The tolerance absorbs small clock drift between containers. |
| 7 | **Token type** `typ === "Bearer"`, non-empty `sub`, and **client** `azp` in `KEYCLOAK_ALLOWED_CLIENTS` | `TokenVerifier` | `typ` rejects ID tokens and refresh tokens used as access tokens. `sub` is needed to identify the user (and for the patient ownership rule). `azp` lets only our own clients (`minicare-web`, `minicare-dev-cli`) call the API. |

`jose` runs checks 2–6 in one call; the order it hits them in practice is signature/key → algorithm → claims. A token that fails several checks is reported with the first failure.

## Errors (RFC 6750)

| Situation | Status | `WWW-Authenticate` | Body `message` |
|-----------|--------|--------------------|----------------|
| No `Authorization` header | 401 | `Bearer realm="minicare"` | `Missing bearer token` |
| Malformed header or any failed check | 401 | `Bearer realm="minicare", error="invalid_token"` | `Invalid or expired token` |
| Keys can't be fetched | 503 | – | `Authorization server unavailable` |

RFC 6750 §3.1 says a request with no credentials at all should get a challenge without an error code, so only rejected tokens carry `error="invalid_token"`.

The body is deliberately generic. The real reason is logged server-side at `warn` level, e.g. `GET /api/me: rejected token: ERR_JWT_CLAIM_VALIDATION_FAILED: unexpected "aud" claim value`. **The token itself is never logged.**

## `AuthUser`: what controllers see

After a token verifies, the guard maps it to `request.user`. `PrincipalService` adds `permissions` and `patientId` once per request (see [authorization.md](authorization.md)).

```ts
type Persona = 'doctor' | 'nurse' | 'patient';

interface AuthUser {
  sub: string;           // Keycloak user id = Patient.keycloakUserId for patients
  username: string;      // preferred_username
  name: string | null;
  email: string | null;
  roles: Persona[];      // realm_access.roles filtered to the three personas
  permissions: Permission[]; // union of ROLE_PERMISSIONS for those roles
  patientId: string | null;  // linked Patient (patients only), else null
}
```

Keycloak's built-in roles (`offline_access`, `uma_authorization`, `default-roles-minicare`) are dropped.

## Using it in code

```ts
@Public()                        // opt out of auth (e.g. health); see authorization.md for the other access rules
@Get('health') check() { … }

@ApiBearerAuth()                 // shows the lock / "Authorize" in Swagger
@Get('me')
@AnyAuthenticated()              // every route needs an access rule (Step 5)
getMe(@CurrentUser() user: AuthUser) { … }
```

- Authentication is automatic: the guard is global (`APP_GUARD`).
- Every route must also declare an access rule (`@Public()`, `@AnyAuthenticated()` or `@RequirePermissions()`); see [authorization.md](authorization.md).
- `@CurrentUser()` throws if used on a public route, where there is no user.

## `GET /api/me`

Returns the `AuthUser`. For a `patient`, `patientId` is the `Patient` whose `keycloakUserId` equals `sub`; for staff, or a patient with no linked record, it is `null`.

```json
{ "sub": "33333333-3333-4333-8333-333333333331", "username": "patient1",
  "name": "Neha Sharma", "email": "patient1@minicare.local",
  "roles": ["patient"], "permissions": ["patient:read:own", "record:read:own"],
  "patientId": "a1000000-0000-4000-8000-000000000001" }
```

## Trying it

```bash
TOKEN=$(scripts/get-token.sh patient1)
curl -i -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/me
```

In Swagger (http://localhost:3000/api/docs), click **Authorize** and paste the token (without `Bearer `).
