# MiniCare

A small clinic portal where **doctors, nurses and patients each see only what their role allows**.
Login is standard **OAuth 2.0 / OpenID Connect** (Authorization Code + PKCE) against **Keycloak**. A **NestJS API** checks every request: token, permission, then ownership.
It is a proof of concept, not production software (see [what production would add](docs/production-gaps.md)).

```mermaid
flowchart LR
  B["Browser<br/>React SPA :5173"]
  K["Keycloak :8080<br/>realm minicare"]
  A["NestJS API :3000<br/>resource server"]
  D[("PostgreSQL :5432")]

  B -- "1. login: Auth Code + PKCE<br/>(password only goes here)" --> K
  B -- "2. REST + Bearer access token" --> A
  A -- "3. fetch signing keys (JWKS), cached" --> K
  A -- "4. Prisma" --> D
```

## Quick start
Needs **Node.js 22+**, **Docker** with Compose v2, **curl** and **jq**.

```bash
npm run setup   # once: installs deps, creates .env files, starts Postgres + Keycloak, migrates + seeds
npm run dev     # API + web together (Ctrl-C stops both)
npm run check   # optional preflight: ✅/❌ per service with a hint how to fix
```

Open **http://localhost:5173** and log in as any persona below.

| What | URL |
|------|-----|
| Web app | http://localhost:5173 |
| API (Swagger UI) | http://localhost:3000/api/docs |
| API health | http://localhost:3000/api/health |
| Keycloak admin console | http://localhost:8080/admin (credentials in `.env`) |

Stop the infrastructure with `docker compose down` (add `-v` to also delete the database).

## Personas
All passwords are `Passw0rd!`. Users come from [keycloak/realm-export.json](keycloak/realm-export.json).

| Username | Role | Name | Lands on |
|----------|------|------|----------|
| doctor1 | doctor | Dr. Asha Mehta | Patients |
| nurse1 | nurse | Ravi Kulkarni | Patients |
| patient1 | patient | Neha Sharma | My health |
| patient2 | patient | Arjun Verma | My health |

## Access matrix
Keycloak issues **roles**; the API maps them to **permissions** and checks those on every route.

| | doctor | nurse | patient |
|---|:---:|:---:|:---:|
| List and search patients | ✅ | ✅ | ❌ 403 |
| View a patient's profile | ✅ any | ✅ any | own only (others: 404) |
| Read records and vitals | ✅ any | ✅ any | own only (others: 404) |
| Add a note / diagnosis | ✅ | ❌ 403 | ❌ 403 |
| Record vitals | ❌ 403 | ✅ | ❌ 403 |

- A patient asking for someone else's chart gets **404, not 403**: the API does not reveal that the patient exists (IDOR defense).
- Records and vitals are **append-only**. The author is always taken from the token, never from the request body.
- The UI hides what you can't do; the API enforces it. [`e2e/tests/api-matrix.spec.ts`](e2e/tests/api-matrix.spec.ts) proves it, request by request.

## Tests
```bash
npm test                  # API unit + API e2e (needs Postgres) + web unit tests
npm run test:e2e          # Playwright: real Keycloak + API + web, all personas, headless
npm run test:e2e:headed   # same, in a visible browser, one test at a time
```

- The Playwright suite needs Postgres and Keycloak running (`npm run setup` or `docker compose up -d`).
- It reuses the API and web app if `npm run dev` is running, and otherwise starts them itself.
- Data it creates is tagged and deleted afterwards. `npm run e2e:cleanup` removes leftovers after an interrupted run.
- More on the tests: [docs/testing.md](docs/testing.md).

## Repository layout
```
apps/api/    NestJS resource server (Prisma + PostgreSQL)
apps/web/    React + Vite SPA (oidc-client-ts, TanStack Query, Tailwind)
e2e/         Playwright full-stack tests (own package.json)
keycloak/    Realm as code, imported on Keycloak startup
scripts/     setup.sh, check-demo.sh, get-token.sh (DEV-only tokens for curl)
docs/        Everything else: start at docs/README.md
```

Each app is a separate npm project. The root `package.json` only holds the scripts that run them together.

## Documentation
| Doc | What it covers |
|-----|----------------|
| [docs/demo-script.md](docs/demo-script.md) | A 10-minute demo with exact clicks and curl commands |
| [docs/README.md](docs/README.md) | Index of all docs |
| [docs/frontend.md](docs/frontend.md) | The PKCE flow, token storage, how `/me` drives the UI |
| [docs/auth.md](docs/auth.md) · [docs/authorization.md](docs/authorization.md) | How the API validates tokens and checks permissions and ownership |
| [docs/api.md](docs/api.md) | Endpoint reference with curl examples |
| [docs/keycloak.md](docs/keycloak.md) | Realm, clients, users, token claims |
| [docs/production-gaps.md](docs/production-gaps.md) | What a real deployment would add |
