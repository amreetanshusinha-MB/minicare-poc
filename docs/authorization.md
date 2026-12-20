# API authorization: permissions and ownership

Authentication (Step 4, [auth.md](auth.md)) establishes **who** the caller is. Authorization decides **what they may do**. MiniCare enforces it in three layers, each with its own status code.

| Layer | Question | Where | Failure |
|-------|----------|-------|---------|
| 1. Authentication | Is there a valid access token? | `JwtAuthGuard` (global) | **401** + `WWW-Authenticate` |
| 2. Permission | Does the caller's role grant an action of this kind? | `PermissionsGuard` (global) + access-rule decorators | **403** `Insufficient permissions` |
| 3. Ownership | May the caller touch *this particular* record? | `AccessPolicy`, called from the service | **404** `Patient not found` |

Layers 1 and 2 run before the controller and never touch the database (apart from looking up the caller's own `patientId`). Layer 3 needs the target id, so it runs in the service.

## Roles → permissions

Single source of truth: `apps/api/src/auth/permissions.ts`.

| Permission | doctor | nurse | patient |
|------------|:------:|:-----:|:-------:|
| `patient:read` | ✅ | ✅ | |
| `patient:read:own` | | | ✅ |
| `record:read` | ✅ | ✅ | |
| `record:read:own` | | | ✅ |
| `record:write` | ✅ | | |
| `vitals:write` | | ✅ | |

The API checks **permissions, never role names**. Changing what a nurse may do is a one-line change to `ROLE_PERMISSIONS`.

A user's permissions are the union across all their persona roles. They are resolved **once per request**, right after token verification, by `PrincipalService`. It also resolves `patientId`, the `Patient` whose `keycloakUserId` equals the token's `sub`, and only does that lookup for users with the `patient` role. Both end up on `request.user` (`AuthUser`).

## Access rules: every route has exactly one

| Decorator | Meaning |
|-----------|---------|
| `@Public()` | No token needed. |
| `@AnyAuthenticated()` | Any valid token, no specific permission (e.g. `/api/me`). |
| `@RequirePermissions(a, b, …)` | Caller needs **at least one** of the listed permissions. |

### Any-of semantics
`@RequirePermissions('patient:read', 'patient:read:own')` lets in staff (`patient:read`) **and** patients (`patient:read:own`). It does **not** mean "needs both". The guard only decides whether the caller may attempt this kind of action at all. When a route lists an `:own` permission, the service **must** then call `AccessPolicy` to check that the record belongs to the caller. If you ever need "all of", write two checks explicitly; don't stretch this decorator.

### Rules are strict
- All three decorators write one metadata key, so a route has one **effective** rule. A handler-level rule overrides a controller-level rule.
- Two rules on the **same** handler or class throw when the class is defined, so the app won't start.
- `@RequirePermissions()` with no arguments is a type error and also throws.

### Fail closed
A route **without** a rule is **denied with 403**, and a warning names it: `PatientsController.foo: route has no access rule, denying`. It still needs a valid token first, because JwtAuthGuard only skips `@Public()` routes. Forgetting a decorator never opens a route.

A unit test (`src/auth/access-rules.coverage.spec.ts`) goes further. It discovers every controller route in `AppModule` and **fails CI** if any lacks a rule, so a missing rule is caught before it ever reaches a request.

### Guard order
Both guards are registered as `APP_GUARD` in `AuthModule`, **JwtAuthGuard first**. Nest applies global guards in the order it scans them, which within one module is the order of the `providers` array. Keeping both in the same array is what guarantees 401 before 403.

Two backstops:
- If PermissionsGuard ever runs without `request.user` on a non-public route, it refuses with 401 instead of guessing.
- An e2e test checks that `GET /api/patients` without a token is **401**, not 403.

## Ownership: why 404 and not 403

`GET /api/patients/:id` is open to patients (they hold `patient:read:own`), so the guard can't stop patient1 from asking for patient2's id. `AccessPolicy.assertCanReadPatient` does:

1. caller has `patient:read` → allowed (staff);
2. caller has `patient:read:own` **and** `user.patientId === id` → allowed;
3. otherwise → **404 `Patient not found`**, the *same* error as a patient that doesn't exist.

This defends against **IDOR** (Insecure Direct Object Reference): guessing or iterating ids to reach other people's data. A 403 would confirm "this patient exists, you just can't see it", which leaks information on its own (e.g. that someone is a patient at this clinic). With an identical 404, a probe learns nothing. The check runs **before** the database lookup, so response timing doesn't hint at existence either.

Denials are still visible to operators. Each one is logged at warn with only `sub`, the requested id and the scope (no tokens, no patient data):

```
WARN [AccessPolicy] ownership denied sub=3333…3331 patientId=a100…0002 scope=patient:read|patient:read:own
WARN [PermissionsGuard] denied sub=3333…3331 route="GET /api/patients" needs any of [patient:read], has [patient:read:own, record:read:own]
```

### Reusing it for other patient-scoped data
`AccessPolicy` works with *scopes*, pairs of permissions (all patients / own only):

```ts
PATIENT_SCOPES.patient      // { any: 'patient:read', own: 'patient:read:own' }
PATIENT_SCOPES.records      // { any: 'record:read',  own: 'record:read:own'  }  (records AND vitals)
PATIENT_SCOPES.recordWrite  // { any: 'record:write' }   staff-only: no `own`
PATIENT_SCOPES.vitalsWrite  // { any: 'vitals:write' }

policy.assertCanAccessPatient(user, patientId, PATIENT_SCOPES.records); // 404 if not allowed
```

In practice, services call `PatientsService.assertAccessible(user, patientId, scope)`. It runs the policy check first and then confirms the patient exists, so "not yours" and "doesn't exist" are always the same 404, for reads and writes alike.

## Clinical data: records and vitals (Step 6)

### Vitals are part of the medical record
There is no separate `vitals:read` permission. Reading vitals uses the records scope (`record:read` / `record:read:own`), because blood pressure, pulse and temperature are part of the clinical record a patient is entitled to see. Anyone who may read a patient's notes may read their vitals. Writing is split by job: doctors write records (`record:write`), nurses write vitals (`vitals:write`).

### Identity comes from the token, never from the body
`authorId` / `authorName` (records) and `recordedById` / `recordedByName` (vitals) are set **server-side** from the verified token: `sub`, and the `name` claim (falling back to `preferred_username`). Two layers enforce this:

1. **The DTOs don't have those fields.** With `whitelist` + `forbidNonWhitelisted`, a body containing `authorName` is rejected with **400** `property authorName should not exist`. It is never silently dropped, so a buggy or malicious client notices.
2. **Services build the Prisma `data` from an explicit field list.** They never spread the DTO, so even if a field slipped past validation it couldn't reach the database. Unit tests feed a DTO with smuggled author fields and assert that the stored author is the token's.

The same goes for `patientId` (always the URL parameter, after the access check) and timestamps (`createdAt` is server time; `recordedAt` may be supplied but not in the future).

### Append-only clinical data
Records and vitals have **no PUT, PATCH or DELETE** endpoints. A clinical record is a legal and audit trail: what was known, who recorded it, and when. Editing or deleting entries in place would destroy that history. Corrections are made by adding a **new** entry (e.g. a NOTE saying "previous BP entry was taken on the wrong arm; corrected reading follows"). Because no such routes exist, there is no update or delete permission to get wrong.

### Audit log
Every successful write is logged at info with ids only:

```
LOG [RecordsService] record.create sub=1111…1111 patientId=a100…0001 recordId=64c2…da49
LOG [VitalsService] vitals.create sub=2222…2222 patientId=a100…0001 vitalsId=1502…433c
```

No titles, content, measured values, names or tokens go into the log.

## Patient endpoints (Step 5)

| Route | Rule | Notes |
|-------|------|-------|
| `GET /api/patients?search=` | `patient:read` | Staff list. Every search word must match first or last name (case-insensitive). |
| `GET /api/patients/me` | `patient:read:own` | Caller's own profile. 404 if the login isn't linked. Declared before `:id`. |
| `GET /api/patients/:id` | `patient:read` *or* `patient:read:own` | `ParseUUIDPipe` (400) + `AccessPolicy` (404). |

Responses are mapped explicitly to DTOs (`patient.mapper.ts`). Raw Prisma rows never leave the API; `keycloakUserId`, for example, is exposed only as `hasLogin: boolean`.

## Checklist: adding a protected endpoint

1. **Pick the access rule** and put it on the handler: `@RequirePermissions(...)`, `@AnyAuthenticated()` or, rarely, `@Public()`. Need a new permission? Add it to `PERMISSIONS` and `ROLE_PERMISSIONS` first.
2. **Patient-scoped data?** Call `PatientsService.assertAccessible(user, patientId, scope)` (or `AccessPolicy.assertCanAccessPatient` plus your own `patientNotFound()`) in the service **before** loading or writing data. Never return a distinguishable "forbidden".
3. **Writes:** take any "who did this" fields from `@CurrentUser()` (`authorOf(user)`), never from the body. Build the Prisma `data` from an explicit field list, and log an audit line with ids only.
4. **Validate input:** `ParseUUIDPipe` for ids, class-validator DTOs for bodies and queries (the global `ValidationPipe` rejects unknown fields).
5. **Map the response** to a DTO explicitly; don't return Prisma objects.
6. **Swagger:** `@ApiBearerAuth()` on the controller, plus `@ApiOkResponse` / `@ApiForbiddenResponse` / `@ApiNotFoundResponse` as they apply.
7. **Test:** run `npm test`. The route-coverage test fails if step 1 was missed. Add policy and guard cases for the new permission.
