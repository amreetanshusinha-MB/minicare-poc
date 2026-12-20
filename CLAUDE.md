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
apps/api/       NestJS resource server (Step 3+)
apps/web/       React + Vite SPA (Step 7)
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

## Coding conventions
- TypeScript `strict` mode everywhere.
- Small, focused files: one responsibility per file.
- No secrets in code. Read all configuration from environment variables through a config layer (e.g. `@nestjs/config`, `import.meta.env`).
- Every app that needs env vars ships an `.env.example`; real `.env` files are git-ignored.
- Keep the POC simple: no premature abstraction.

## Build steps
- [ ] 1. Repo scaffold — **in progress**
- [ ] 2. Keycloak realm
- [ ] 3. NestJS + Prisma + seed
- [ ] 4. JWT auth + global guard + `/me`
- [ ] 5. Permissions guard + ownership
- [ ] 6. Patient / records / vitals endpoints
- [ ] 7. React PKCE login + role UI
- [ ] 8. e2e tests + demo README
