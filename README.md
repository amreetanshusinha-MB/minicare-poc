# MiniCare

MiniCare is a small proof-of-concept healthcare app. It shows **OAuth 2.0 / OpenID Connect** with **role- and permission-based access control**:

- **Keycloak** is the authorization server (realm `minicare`).
- A **NestJS** API acts as the resource server. It validates JWTs and stores data in PostgreSQL through Prisma.
- A **React** SPA signs users in with Authorization Code + PKCE.

Three personas (doctor, nurse and patient) see and do different things.

> This is a POC, not production software.

## Prerequisites
- [Node.js](https://nodejs.org/) LTS (v22 or newer)
- [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2

## Start the infrastructure
```bash
cp .env.example .env      # then set local values
docker compose up -d      # starts Postgres + Keycloak
docker compose ps         # postgres should show "healthy"
```

Stop it with `docker compose down`. Add `-v` to also delete the Postgres data volume.

The API and web app run locally with npm (see below).

## Run the API
Needs the infrastructure above to be running.

```bash
cd apps/api
cp .env.example .env      # set DATABASE_URL to match the root .env Postgres credentials
npm install               # also generates the Prisma client
npm run db:migrate        # apply migrations + generate client
npm run db:seed           # load demo patients, records, vitals (safe to re-run)
npm run start:dev         # http://localhost:3000/api
```

- Health: http://localhost:3000/api/health returns `{"status":"ok","db":"up"}`, or 503 if the database is down.
- Swagger UI: http://localhost:3000/api/docs. Click **Authorize** and paste a token from `scripts/get-token.sh <user>`.
- Every other route needs a Keycloak access token: `curl -H "Authorization: Bearer $(scripts/get-token.sh doctor1)" http://localhost:3000/api/me`. See [docs/auth.md](docs/auth.md).
- Full endpoint list, request rules and curl examples: [docs/api.md](docs/api.md). Authorization rules: [docs/authorization.md](docs/authorization.md).

Other scripts:

| Script | What it does |
|--------|--------------|
| `npm run db:reset` | Drop the database, re-apply migrations and re-seed |
| `npm run db:studio` | Browse the data in Prisma Studio |
| `npm run build` | Compile to `dist/` |
| `npm run lint` | Lint with oxlint |
| `npm test` | Unit tests |
| `npm run test:e2e` | e2e tests (Postgres must be running) |

The API checks its environment at startup and refuses to start if a variable is missing or invalid.

## Service URLs
| Service        | URL                          |
|----------------|------------------------------|
| Keycloak admin | http://localhost:8080/admin  |
| API            | http://localhost:3000/api (Swagger: `/api/docs`) |
| Web app        | http://localhost:5173 (Step 7)  |
| PostgreSQL     | `localhost:5432`, database `minicare` |

Sign in to the Keycloak admin console with `KEYCLOAK_ADMIN_USER` / `KEYCLOAK_ADMIN_PASSWORD` from your `.env`.

## Persona logins
Demo users in the `minicare` realm. They are imported from [keycloak/realm-export.json](keycloak/realm-export.json); see [docs/keycloak.md](docs/keycloak.md) for details.

| Username | Password    | Role    | Name           | Can do |
|----------|-------------|---------|----------------|--------|
| doctor1  | `Passw0rd!` | doctor  | Asha Mehta     | Read patients and records, write records |
| nurse1   | `Passw0rd!` | nurse   | Ravi Kulkarni  | Read patients and records, write vitals |
| patient1 | `Passw0rd!` | patient | Neha Sharma    | Read only their own patient data and records |
| patient2 | `Passw0rd!` | patient | Arjun Verma    | Same as patient1, for their own data |

For API testing, get a token without a browser (dev only):

```bash
TOKEN=$(scripts/get-token.sh doctor1)
```
