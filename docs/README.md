# MiniCare docs

| Doc | One line |
|-----|----------|
| [demo-script.md](demo-script.md) | 10-minute talk track with exact clicks, curl commands and a "if something breaks" table |
| [keycloak.md](keycloak.md) | The `minicare` realm as code: roles, clients, users, token claims and how to get a token |
| [auth.md](auth.md) | How the API validates access tokens (jose, JWKS, issuer, audience, azp) and its 401/503 behaviour |
| [authorization.md](authorization.md) | Permissions, access-rule decorators, fail-closed guard and the ownership policy (404 against IDOR) |
| [api.md](api.md) | Endpoint reference, validation rules and curl examples |
| [frontend.md](frontend.md) | The SPA: PKCE flow with real URLs, where tokens live, how `/me` drives the UI, token inspector |
| [testing.md](testing.md) | All test suites, the Playwright full-stack setup and how test data is tagged and cleaned up |
| [production-gaps.md](production-gaps.md) | What a real deployment would add, and why |

## Running the pieces by hand
`npm run setup` ([scripts/setup.sh](../scripts/setup.sh)) does all of this. The manual equivalent:

```bash
cp .env.example .env                        # set Postgres + Keycloak admin credentials
docker compose up -d                        # Postgres + Keycloak (Keycloak needs ~20 s)

cd apps/api
cp .env.example .env                        # DATABASE_URL must match the root .env
npm install && npx prisma migrate deploy && npm run db:seed
npm run start:dev                           # http://localhost:3000/api

cd ../web
cp .env.example .env
npm install && npm run dev                  # http://localhost:5173 (fixed port)
```

Useful scripts in `apps/api`:

| Script | What it does |
|--------|--------------|
| `npm run db:seed` | Load or refresh the demo data (idempotent upserts; safe to re-run) |
| `npm run db:reset` | Drop the database, re-apply migrations and re-seed (wipes test entries too) |
| `npm run db:studio` | Browse the data in Prisma Studio |
| `npm run lint` / `npm run build` | oxlint / compile to `dist/` |

`apps/web` has `npm run build`, `npm run lint` and `npm test`.
