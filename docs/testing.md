# Testing

| Suite | Command | Needs | What it covers |
|-------|---------|-------|----------------|
| API unit | `npm --prefix apps/api test` | nothing | Token verification (local JWKS), guards, permissions, ownership policy, validation, route-rule coverage |
| API e2e | `npm --prefix apps/api run test:e2e` | Postgres | HTTP endpoints with locally signed Keycloak-shaped tokens |
| Web unit | `npm --prefix apps/web test` | nothing | `can()`, the API client's 401/403/404 handling, form validation, doctor vs nurse forms |
| Full stack | `npm run test:e2e` | Postgres + Keycloak | Real login and real API, all four personas (Playwright) |

`npm test` at the root runs the first three in order.

## Full-stack e2e (`e2e/`)
Playwright runs against the **real** Keycloak, API and web app.

- **Servers:** the API (`:3000`) and web app (`:5173`) are reused if `npm run dev` is running. Otherwise Playwright starts them and stops them afterwards. Postgres and Keycloak must already be up; the global setup fails fast with a hint if not.
- **Login:** the `login` project signs each persona in once through Keycloak's actual login form. It saves the Keycloak SSO cookies to `e2e/.auth/<persona>.json` (git-ignored). The specs reuse them: clicking **Log in** then goes through the real redirect and code exchange, but Keycloak skips the form. The app's own tokens live in sessionStorage, so the full flow still runs for every page.
- **Headless by default.** `npm run test:e2e:headed` shows the browser and runs one test at a time.

| Spec | Proves |
|------|--------|
| `auth.spec.ts` | Landing page for visitors; the authorize request uses `code_challenge_method=S256`; the token request sends a `code_verifier` and no secret; the password is only posted to Keycloak; logout ends the Keycloak session |
| `doctor.spec.ts` | Lands on Patients, sees all 4 patients, search works, adds a diagnosis, has no vitals form |
| `nurse.spec.ts` | Lands on Patients, invalid vitals are blocked client-side with no request sent, records vitals, has no record form |
| `patient.spec.ts` | patient1 lands on My health and sees the diagnosis signed "Dr. Asha Mehta"; `/patients` shows "Not allowed"; patient2's URL shows "Patient not found" (API 404); patient2 doesn't see patient1's data |
| `api-matrix.spec.ts` | No browser: about 40 requests (every persona × every endpoint) with tokens from `minicare-dev-cli`, covering 200/201/400/401/403/404, plus a tampered token → 401 |

### Test data
- **Tagging:** every row a test creates is tagged. Record titles start with **`[e2e]`**. Vitals use the exact combination **177/77, pulse 77, 37.7 °C, SpO₂ 77**.
- **Cleanup:** `support/cleanup.ts` deletes only tagged rows written by the test personas. It runs before the run (leftovers from an interrupted run) and after it. It never resets the database.
- **Manual cleanup:** `npm run e2e:cleanup` from the root.
- **Independence:** each spec sets up what it needs. `patient.spec.ts` creates its own diagnosis through the API instead of relying on `doctor.spec.ts`. Nurse UI tests write to Priya Nair and API-matrix writes go to Rohan Deshpande, so parallel runs don't collide on the "Latest" row.
- **Retries are off,** so a flaky test fails visibly.
