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

The API and web app run locally with npm. Instructions will follow in later steps.

## Service URLs
| Service        | URL                          |
|----------------|------------------------------|
| Keycloak admin | http://localhost:8080/admin  |
| API            | http://localhost:3000 (Step 3+) |
| Web app        | http://localhost:5173 (Step 7)  |
| PostgreSQL     | `localhost:5432`, database `minicare` |

Sign in to the Keycloak admin console with `KEYCLOAK_ADMIN_USER` / `KEYCLOAK_ADMIN_PASSWORD` from your `.env`.

## Persona logins
_Coming in Step 2: demo users for the doctor, nurse and patient roles will be listed here._

| Persona | Username | Password | Can do |
|---------|----------|----------|--------|
| Doctor  | TBD      | TBD      | Read patients and records, write records |
| Nurse   | TBD      | TBD      | Read patients and records, write vitals |
| Patient | TBD      | TBD      | Read only their own patient data and records |
