# MiniCare — project context

## Purpose
MiniCare is a small proof-of-concept healthcare app. It shows OAuth 2.0 / OIDC integration with role- and permission-based access control. It is a POC, not production: keep everything simple.

## Tech decisions (fixed)
- **Authorization Server:** Keycloak (Docker, dev mode), realm `minicare`
- **Backend:** NestJS (TypeScript) in `apps/api`. Resource Server that validates JWTs via the Keycloak JWKS endpoint. Prisma + PostgreSQL.
- **Frontend:** React + Vite + TypeScript in `apps/web`. Public OIDC client using Authorization Code + PKCE (`react-oidc-context`).
- **Personas:** Keycloak realm roles `doctor`, `nurse`, `patient`
- **Infra:** `docker-compose.yml` runs only Postgres and Keycloak. The API and web app run locally with npm.

## Folder structure
```
apps/api/       NestJS resource server (src/, prisma/, test/)
apps/web/       React + Vite SPA
e2e/            Playwright full-stack tests (own package.json)
scripts/        setup.sh, check-demo.sh, get-token.sh
keycloak/       Realm export JSON, auto-imported on Keycloak startup (Step 2)
docs/           Extra documentation
docker-compose.yml
.env.example    Template for .env (copy, never commit .env)
```

## Ports
| Service    | Port | URL                     |
|------------|------|-------------------------|
| Keycloak   | 8080 | http://localhost:8080   |
| API        | 3000 | http://localhost:3000   |
| Web        | 5173 | http://localhost:5173   |
| PostgreSQL | 5432 | localhost:5432          |

## Personas and permissions
| Role    | Permissions                                   |
|---------|-----------------------------------------------|
| doctor  | `patient:read`, `record:read`, `record:write` |
| nurse   | `patient:read`, `record:read`, `vitals:write` |
| patient | `patient:read:own`, `record:read:own`         |

**Ownership rule:** a patient may only access data where `Patient.keycloakUserId` equals the token's `sub` claim.

## Keycloak / token facts (Step 2)
Details are in `docs/keycloak.md`. The realm is defined as code in `keycloak/realm-export.json`.
- **Issuer:** `http://localhost:8080/realms/minicare`
- **JWKS:** `http://localhost:8080/realms/minicare/protocol/openid-connect/certs`
- **Audience:** the API must require `aud` to contain `minicare-api`. An audience mapper on the `minicare-web` and `minicare-dev-cli` clients adds it.
- **Roles:** read them from `realm_access.roles` (ignore `offline_access`, `uma_authorization`, `default-roles-minicare`).
- **Clients:** `minicare-api` (audience only, no flows), `minicare-web` (public, Auth Code + PKCE S256), `minicare-dev-cli` (DEV ONLY password grant, used by `scripts/get-token.sh <user>`).
- **Users:** all have password `Passw0rd!`. Their ids are fixed and become the token's `sub`; use them as `Patient.keycloakUserId` in the seed.

| Username | Role    | Fixed id (`sub`)                       |
|----------|---------|----------------------------------------|
| doctor1  | doctor  | `11111111-1111-4111-8111-111111111111` |
| nurse1   | nurse   | `22222222-2222-4222-8222-222222222222` |
| patient1 | patient | `33333333-3333-4333-8333-333333333331` |
| patient2 | patient | `33333333-3333-4333-8333-333333333332` |

## API (Step 3)
- **Stack:** NestJS 12 (ESM: relative imports end in `.js`; no `__dirname`), TypeScript 6 strict, Vitest (`vi.fn()`), oxlint, Prisma 7.10 + `@prisma/adapter-pg`.
- **HTTP:** global prefix `api`; Swagger at `/api/docs` (Bearer scheme declared). Global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform). CORS is limited to `CORS_ORIGIN`. Shared setup is in `src/setup-app.ts`, also used by e2e tests.
- **Config:** `@nestjs/config` + zod (`src/config/env.validation.ts`). The app fails fast on a missing or invalid variable. Inject `ConfigService<Env, true>`. Variables: `PORT`, `DATABASE_URL`, `CORS_ORIGIN`, `KEYCLOAK_ISSUER`, `KEYCLOAK_AUDIENCE`.
- **Prisma 7 conventions:**
  - `prisma.config.ts` holds the datasource URL (loads `.env` via dotenv) and the seed command.
  - The generator is `prisma-client`, output `src/generated/prisma` (git-ignored, rebuilt by `postinstall` / `prebuild` / `db:migrate`).
  - Import from `../generated/prisma/client.js`. `PrismaClient` requires the `PrismaPg` adapter.
  - `migrate dev` and `migrate reset` no longer generate or seed automatically.
- **PrismaModule** is global; inject `PrismaService`.
- **Health:** `GET /api/health` (`@Public()`) runs `SELECT 1` and returns `{status:"ok",db:"up"}`, or 503 `{status:"error",db:"down"}`.

## Auth (Step 4)
Details are in `docs/auth.md`. Code is in `src/auth/`.
- **All routes are protected by default.** A global `JwtAuthGuard` (`APP_GUARD`) requires a valid Keycloak access token, except on `@Public()` routes.
- **Getting the caller:** `@CurrentUser() user: AuthUser` gives `{ sub, username, name, email, roles, permissions, patientId }`. `roles` contains only `doctor` / `nurse` / `patient`.
- **Swagger:** add `@ApiBearerAuth()` to every protected controller.
- **Validation:** `jose` (not Passport). `TokenVerifier` runs `jwtVerify` with RS256 only, exact `iss`, `aud` ∋ `KEYCLOAK_AUDIENCE`, and 30 s clock tolerance, then checks `typ === "Bearer"`, a non-empty `sub`, and `azp` ∈ `KEYCLOAK_ALLOWED_CLIENTS` (env, comma-separated).
- **JWKS:** the URL is derived from the issuer; the key set is created once and lazily fetched and cached by jose.
- **Errors:** 401 with `WWW-Authenticate: Bearer realm="minicare"` (no token) or `…, error="invalid_token"` (bad token), and a generic body. If Keycloak's keys are unreachable the API returns 503. The reason is logged at warn; the token is never logged.
- **`GET /api/me`** returns the AuthUser plus `patientId`: the linked Patient for `patient` users, otherwise null.
- **Tests:** `src/auth/jwt-auth.guard.spec.ts` uses a locally generated RSA key and a local JWKS; follow that pattern for guard tests.

## Authorization (Step 5)
Details are in `docs/authorization.md`.
- **CONVENTION: every route needs exactly one access rule.** Use `@Public()`, `@AnyAuthenticated()` or `@RequirePermissions(...anyOf)` from `src/auth/access-rules.ts`. A route with no rule is denied (403, fail closed). `src/auth/access-rules.coverage.spec.ts` fails `npm test` if any route lacks a rule. Two rules on one target throw at startup; a handler rule overrides a controller rule.
- **`@RequirePermissions` is any-of.** If the list includes an `:own` permission, the service MUST call `AccessPolicy` before loading data.
- **Permissions:** `src/auth/permissions.ts` (`PERMISSIONS`, `ROLE_PERMISSIONS`, `permissionsFor`) is the single source of truth. Check permissions, never role names.
- **Principal:** `PrincipalService` resolves `permissions` and `patientId` once per request, inside JwtAuthGuard (patients only hit the DB).
- **Guard order:** both `APP_GUARD`s are in `AuthModule.providers`, JwtAuthGuard first. That gives 401 before 403; an e2e test checks it.
- **Ownership:** call `AccessPolicy.assertCanAccessPatient(user, patientId, PATIENT_SCOPES.records)` (or `assertCanReadPatient`). It returns the same 404 `Patient not found` (`patientNotFound()`) as a truly missing patient (IDOR defense) and logs `ownership denied sub=… patientId=…`.
- **Patients API:** `GET /api/patients?search=` (`patient:read`), `GET /api/patients/me` (`patient:read:own`, declared before `:id`), `GET /api/patients/:id` (`patient:read` | `patient:read:own` + `ParseUUIDPipe` + AccessPolicy). DTOs are mapped explicitly in `patient.mapper.ts`.
- **Test helper:** `src/auth/testing/users.ts` `makeUser(roles, patientId)` (excluded from the build).

## Clinical endpoints (Step 6)
The full endpoint table is in `docs/api.md`; the rules are in `docs/authorization.md`.
- `GET|POST /api/patients/:id/records` (read: `record:read`|`record:read:own`; write: `record:write`) and `GET|POST /api/patients/:id/vitals` (read: the records scope, since **vitals are part of the medical record**; write: `vitals:write`). `?limit` defaults to 20, max 100; lists are newest first.
- **Append-only:** never add PUT/PATCH/DELETE for records or vitals. Corrections are new entries.
- **Identity from the token, never the body:** `authorOf(user)` (`src/common/author.ts`) sets authorId/authorName and recordedById/recordedByName. Services build Prisma `data` from explicit field lists. The DTOs omit those fields, so the global pipe returns 400 if a client sends them.
- **Access:** `PatientsService.assertAccessible(user, patientId, PATIENT_SCOPES.x)` runs the policy, then checks existence; both failures give the same 404. Scopes: `patient`, `records`, `recordWrite`, `vitalsWrite`.
- **Audit:** `record.create` / `vitals.create` are logged at info with sub, patientId and the new id only.
- **Validation:** `createValidationPipe()` (`src/common/validation.ts`) is the single pipe config. `src/common/testing/validate.ts` `validateAs(Dto, body)` runs it in unit tests. Custom validators (`IsLessThanProperty`, `IsNotInFuture`) are in `src/common/validators.ts`.
- **e2e without Keycloak:** `test/support/tokens.ts` signs Keycloak-shaped tokens with a local key; override the `JWKS` provider with its JWKS. e2e tests need Postgres and must delete the rows they create.
- `temperatureC` is a Prisma Decimal in the DB; DTOs return `.toNumber()`.
- **Names carry no titles:** authorName is "Asha Mehta" (token `name`) in both seed and new records; the UI adds "Dr." for the doctor role.
- **Reset:** Prisma blocks `migrate reset` (`npm run db:reset`) when an AI agent runs it, until the user consents explicitly. Ask before running it.

### Schema summary (`prisma/schema.prisma`)
All ids are UUIDs.
- **Patient**: `keycloakUserId?` (unique), `firstName`, `lastName`, `dateOfBirth` (date), `gender` (MALE/FEMALE/OTHER), `phone?`, `bloodGroup?`, timestamps.
- **MedicalRecord**: `patientId` → Patient (cascade), `type` (NOTE/DIAGNOSIS), `title`, `content`, `authorId` (doctor's `sub`), `authorName`, `createdAt`.
- **VitalSign**: `patientId` → Patient (cascade), `systolic`, `diastolic`, `pulse`, `temperatureC` Decimal(4,1), `spo2?`, `recordedById` (nurse's `sub`), `recordedByName`, `recordedAt`.
- Records and vitals are indexed on `patientId`.

### Patient ↔ Keycloak linking rule
`Patient.keycloakUserId` holds the Keycloak user id, which is the token's `sub`. A caller with the `patient` role resolves "their" patient with `findUnique({ where: { keycloakUserId: sub } })` and may only touch that patient's rows. Patients with a null `keycloakUserId` have no login and are visible only to staff.

### Seeded patients (`prisma/seed.ts`, idempotent upserts with fixed ids)
| Patient id                             | Name            | keycloakUserId            | Records | Vitals |
|----------------------------------------|-----------------|---------------------------|---------|--------|
| `a1000000-0000-4000-8000-000000000001` | Neha Sharma     | patient1 (`…333333333331`) | 2 | 2 |
| `a1000000-0000-4000-8000-000000000002` | Arjun Verma     | patient2 (`…333333333332`) | 1 | 2 |
| `a1000000-0000-4000-8000-000000000003` | Priya Nair      | null (no login)            | 2 | 2 |
| `a1000000-0000-4000-8000-000000000004` | Rohan Deshpande | null (no login)            | 1 | 2 |

Record ids are `b1000000-0000-4000-8000-00000000000{1..6}` and vital ids are `c1000000-0000-4000-8000-00000000000{1..8}`. Records are authored by doctor1 (`authorName` "Asha Mehta"); vitals are recorded by nurse1 ("Ravi Kulkarni").

## Web app (Step 7)
Details are in `docs/frontend.md`. Code is in `apps/web/src/`.
- **Stack:** Vite 8, React 19, TypeScript 7 strict (`erasableSyntaxOnly`: no parameter properties or enums), react-router 8 (`createBrowserRouter` from `react-router`, `RouterProvider` from `react-router/dom`, router created once outside React), TanStack Query 5, oidc-client-ts 3 + react-oidc-context 3, Tailwind 4 (`@tailwindcss/vite`, shared classes as `@utility` in `index.css`), Vitest + Testing Library (jsdom), oxlint.
- **Port 5173 with `strictPort`:** Keycloak only accepts redirect URIs under `http://localhost:5173/*`.
- **Env:** `VITE_OIDC_AUTHORITY`, `VITE_OIDC_CLIENT_ID`, `VITE_API_BASE_URL`, read only in `src/config.ts`.
- **Auth:** `src/auth/oidc-config.ts`. Code + PKCE S256, tokens in sessionStorage, automatic silent renew (refresh token). `onSigninCallback` cleans the URL and goes to `safeReturnTo(state)` (same-origin paths only). Logout clears the query cache, then `signoutRedirect()`.
- **CONVENTION: UI decisions use `/me` permissions only.** Call `useMe().can(permission)` (`src/me/`). Never decode the token for authorization, never check role names (roles are only for the badge and the "Dr." prefix). The UI hides; the API enforces.
- **API calls:** `useApi()` → `createApiClient()` (`src/api/client.ts`): Bearer token, 401 → `signinSilent` once + retry → `signinRedirect`; errors become `ApiError` with user-facing messages. Query and mutation hooks are in `src/api/queries.ts`. No special case for 404: the IDOR 404 shows as "Patient not found".
- **Client validation** in `src/lib/validation.ts` mirrors the API DTO rules; keep the two in sync.
- **DEV-only code** (`src/dev/`: token inspector, demo personas) is loaded only via `import.meta.env.DEV ? lazy(() => import(...)) : null`, so the production build leaves it out.
- **Tests:** `src/test/setup.ts` registers jest-dom and `cleanup()` (no Vitest globals). Component tests mock `api/use-api`; fixtures are in `src/test/fixtures.ts`.

## One-command scripts and e2e (Step 8)
Details are in `docs/testing.md`; the demo talk track is `docs/demo-script.md`.
- **Root `package.json`** only orchestrates; the apps stay independent npm projects (no workspaces). Scripts: `setup` (`scripts/setup.sh`: deps, `.env` files with generated local credentials, compose, wait for Keycloak, `migrate deploy` + seed), `dev` (concurrently: api + web), `check` (`scripts/check-demo.sh` preflight), `test` (api unit + api e2e + web), `test:e2e`, `test:e2e:headed`, `e2e:cleanup`.
- **Playwright (`e2e/`)** runs against the real stack. `webServer` reuses a running `npm run dev` or starts api + web; Postgres + Keycloak must be up. The `login` project logs each persona in through the Keycloak form and saves SSO cookies to `e2e/.auth/` (git-ignored). Projects: `login`, `api` (request-level matrix, no browser) and `browser`. Retries are off.
- **Test data CONVENTION:** e2e rows must be tagged. Record titles start with `[e2e]`; vitals use exactly 177/77, pulse 77, 37.7 °C, SpO₂ 77 (`E2E_TAG` / `E2E_VITALS` in `e2e/support/env.ts`). `support/cleanup.ts` deletes only tagged rows (before and after each run). Never reset the DB from tests.
- `e2e/` uses Node's native TypeScript: imports keep the `.ts` extension.

## Coding conventions
- TypeScript `strict` mode everywhere.
- Small, focused files: one responsibility per file.
- No secrets in code. Read all configuration from environment variables through a config layer (e.g. `@nestjs/config`, `import.meta.env`).
- Every app that needs env vars ships an `.env.example`; real `.env` files are git-ignored.
- Keep the POC simple: no premature abstraction.

## Build steps
- [x] 1. Repo scaffold
- [x] 2. Keycloak realm
- [x] 3. NestJS + Prisma + seed
- [x] 4. JWT auth + global guard + `/me`
- [x] 5. Permissions guard + ownership
- [x] 6. Patient / records / vitals endpoints
- [x] 7. React PKCE login + role UI
- [x] 8. e2e tests + demo README

**POC complete** (tagged `v0.1.0-poc`).
