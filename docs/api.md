# MiniCare API reference

Base URL: `http://localhost:3000/api` · Swagger UI: http://localhost:3000/api/docs (click **Authorize**, paste a token).

Every route has exactly one access rule ([authorization.md](authorization.md)). Status codes common to all protected routes:

- **401** missing, invalid or expired token ([auth.md](auth.md))
- **403** token is fine, but the role lacks the permission
- **404** patient doesn't exist **or isn't yours** (the response is identical)
- **400** bad id (not a UUID), invalid body or query, or a field the client may not send
- **503** Keycloak keys unreachable (auth) or database down (health)

## Endpoints

| Method | Path | Access rule | doctor | nurse | patient | Success | Errors |
|--------|------|-------------|:------:|:-----:|:-------:|---------|--------|
| GET | `/health` | `@Public()` | ✅ | ✅ | ✅ | 200 `{status,db}` | 503 |
| GET | `/me` | `@AnyAuthenticated()` | ✅ | ✅ | ✅ | 200 user + permissions + patientId | 401 |
| GET | `/patients?search=` | `patient:read` | ✅ | ✅ | ❌ | 200 list | 401, 403, 400 |
| GET | `/patients/me` | `patient:read:own` | ❌ | ❌ | ✅ own | 200 profile | 401, 403, 404 (not linked) |
| GET | `/patients/:id` | `patient:read` \| `patient:read:own` | ✅ | ✅ | own only | 200 profile | 401, 400, 404 |
| GET | `/patients/:id/records?type=&limit=` | `record:read` \| `record:read:own` | ✅ | ✅ | own only | 200 list, newest first | 401, 400, 404 |
| POST | `/patients/:id/records` | `record:write` | ✅ | ❌ | ❌ | **201** record | 401, 403, 400, 404 |
| GET | `/patients/:id/vitals?limit=` | `record:read` \| `record:read:own` | ✅ | ✅ | own only | 200 list, newest `recordedAt` first | 401, 400, 404 |
| POST | `/patients/:id/vitals` | `vitals:write` | ❌ | ✅ | ❌ | **201** vitals | 401, 403, 400, 404 |

"own only" means a patient gets 200 for their own linked patient id and 404 for any other.

There are **no PUT, PATCH or DELETE** routes: records and vitals are append-only (see [authorization.md](authorization.md#append-only-clinical-data)).

## Request bodies

**POST `/patients/:id/records`**

| Field | Rule |
|-------|------|
| `type` | `NOTE` or `DIAGNOSIS` |
| `title` | string, trimmed, 1–120 chars |
| `content` | string, trimmed, 1–5000 chars |

**POST `/patients/:id/vitals`**

| Field | Rule |
|-------|------|
| `systolic` | integer 50–260 (mmHg) |
| `diastolic` | integer 30–160, **must be less than `systolic`** |
| `pulse` | integer 20–250 (beats/min) |
| `temperatureC` | number 30.0–45.0, at most one decimal |
| `spo2` | optional integer 50–100 (%) |
| `recordedAt` | optional ISO 8601 date-time; defaults to now; **must not be in the future** (1 min clock tolerance) |

Anything else in the body, including `authorId`, `authorName`, `recordedById`, `recordedByName`, `patientId` and `createdAt`, is rejected with **400** `property X should not exist`. Authorship always comes from the token.

## Query parameters

- `limit`: 1–100, default 20 (records and vitals lists).
- `type`: `NOTE` or `DIAGNOSIS` (records list).
- `search`: patient list. Every word must match the first or last name, case-insensitive.

## Responses

All responses are explicit DTOs (see Swagger for schemas). Notable details:

- Dates of birth are `YYYY-MM-DD`; timestamps are ISO 8601 UTC.
- `temperatureC` is a plain JSON number (`36.8`), not a decimal string.
- `authorId` / `recordedById` are the Keycloak `sub` of whoever wrote the entry; `authorName` / `recordedByName` is the `name` claim from their token at the time of writing.

## Examples

```bash
# tokens (dev-only password grant via minicare-dev-cli)
DOC=$(scripts/get-token.sh doctor1)
NURSE=$(scripts/get-token.sh nurse1)
PAT=$(scripts/get-token.sh patient1)
P1=a1000000-0000-4000-8000-000000000001   # Neha Sharma = patient1

# who am I?
curl -s -H "Authorization: Bearer $PAT" http://localhost:3000/api/me | jq

# staff: find a patient
curl -s -H "Authorization: Bearer $NURSE" "http://localhost:3000/api/patients?search=sharma" | jq

# patient: my own profile and records
curl -s -H "Authorization: Bearer $PAT" http://localhost:3000/api/patients/me | jq
curl -s -H "Authorization: Bearer $PAT" "http://localhost:3000/api/patients/$P1/records?limit=5" | jq

# doctor: add a diagnosis (author is taken from the token)
curl -s -X POST -H "Authorization: Bearer $DOC" -H 'Content-Type: application/json' \
  -d '{"type":"DIAGNOSIS","title":"Vitamin D deficiency","content":"Start cholecalciferol weekly for 8 weeks."}' \
  http://localhost:3000/api/patients/$P1/records | jq

# nurse: record vitals
curl -s -X POST -H "Authorization: Bearer $NURSE" -H 'Content-Type: application/json' \
  -d '{"systolic":118,"diastolic":76,"pulse":72,"temperatureC":36.8,"spo2":98}' \
  http://localhost:3000/api/patients/$P1/vitals | jq

# rejected: trying to set the author yourself -> 400
curl -s -X POST -H "Authorization: Bearer $DOC" -H 'Content-Type: application/json' \
  -d '{"type":"NOTE","title":"x","content":"y","authorName":"Someone Else"}' \
  http://localhost:3000/api/patients/$P1/records
```

Writes add rows. To return to the clean seed data, run `npm run db:reset` in `apps/api` (this wipes the local dev database).
