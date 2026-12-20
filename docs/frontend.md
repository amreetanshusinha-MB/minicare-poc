# Frontend (apps/web)

A React + Vite + TypeScript SPA. It signs users in at Keycloak with **Authorization Code + PKCE** and calls the MiniCare API with the access token. The UI adapts to the caller's **permissions from `/api/me`**, never to roles decoded from the token.

| Piece | Library |
|-------|---------|
| OIDC | `oidc-client-ts` + `react-oidc-context` |
| Routing | `react-router` (data router; `RouterProvider` from `react-router/dom`) |
| Server state | TanStack Query |
| Styling | Tailwind CSS (Vite plugin) |
| Tests | Vitest + Testing Library (jsdom) |

Configuration comes from `apps/web/.env` (see `.env.example`):

| Variable | Value |
|----------|-------|
| `VITE_OIDC_AUTHORITY` | `http://localhost:8080/realms/minicare` |
| `VITE_OIDC_CLIENT_ID` | `minicare-web` |
| `VITE_API_BASE_URL` | `http://localhost:3000/api` |

## The login flow (PKCE)
`minicare-web` is a **public** client: no client secret, because anything shipped to a browser is public. PKCE stops a stolen authorization code from being exchanged by anyone except the browser that started the login.

1. **Start.** The user clicks **Log in**, or opens a protected page such as `/patients/…`. The app calls `signinRedirect({ state: { returnTo } })`. `oidc-client-ts` creates a random `code_verifier` and keeps it in sessionStorage. It derives `code_challenge = BASE64URL(SHA-256(code_verifier))`, then redirects to:
   ```
   http://localhost:8080/realms/minicare/protocol/openid-connect/auth
     ?client_id=minicare-web
     &redirect_uri=http://localhost:5173/callback
     &response_type=code
     &scope=openid profile email
     &state=…
     &code_challenge=…
     &code_challenge_method=S256
   ```
2. **Log in.** The user signs in on Keycloak's own page. The SPA never sees the password.
3. **Callback.** Keycloak redirects to `http://localhost:5173/callback?code=…&state=…`. Keycloak only accepts redirect URIs under `http://localhost:5173/*` for this client, so the dev server runs with `strictPort`.
4. **Token exchange.** The library POSTs to `http://localhost:8080/realms/minicare/protocol/openid-connect/token` with `grant_type=authorization_code`, the `code` and the original `code_verifier` (no secret). Keycloak hashes the verifier and compares it with the challenge from step 1.
5. **Back to work.** `onSigninCallback` removes `?code&state` from the address bar with `history.replaceState`. It then navigates to `returnTo`. `safeReturnTo()` only accepts same-origin paths (`/…`, never `//host` or a full URL), so the login state cannot be used as an open redirect.

**Verified (headless Chrome against the real Keycloak):** the authorize request carried `code_challenge` and `code_challenge_method=S256`. The token request carried a 96-character `code_verifier` and no `client_secret`.

**Logout.** `signoutRedirect()` goes to `…/protocol/openid-connect/logout` with the ID token hint. That ends the Keycloak SSO session, not just the local one. Keycloak then returns to `http://localhost:5173/`. Before redirecting, the app also clears the TanStack Query cache, so no patient data stays in memory. After a logout, logging in again asks for the username and password again.

## Where tokens live, and why
- The tokens (access, ID and refresh) live in **sessionStorage**, the `oidc-client-ts` default. They are scoped to the tab and gone when it closes. Unlike cookies, they are never sent automatically, so CSRF does not apply.
- **The trade-off:** any script running on the page (an XSS bug, a compromised npm package) can read sessionStorage. Keeping tokens only in memory barely helps, because injected script can call the API as the user anyway.
- **What we rely on:** the access token is short-lived (15 min) and has a fixed audience (`minicare-api`). We also add no third-party scripts, and React escapes output by default.
- **Silent renew:** `automaticSilentRenew` refreshes about a minute before expiry. It uses the refresh token, so no hidden iframe is needed.
- **Production alternative, the BFF:** a small backend-for-frontend is the confidential client. It does the code exchange server-side and keeps the tokens on the server. The browser gets only an `HttpOnly; Secure; SameSite` session cookie, and the BFF proxies API calls and attaches the token. JavaScript then never holds a token at all. The cost is one more service plus CSRF protection for the cookie. For a POC whose goal is to *show* the OAuth flow, a pure SPA is simpler and easier to inspect.

## UI hides, API enforces
Every rule in the UI is a **convenience**. The API makes the real decision on every request: the JWT guard, then the permission guard, then the ownership policy (see [authorization.md](authorization.md)).

- A nurse never sees the record form. A hand-crafted POST from a nurse's token would still get 403 from the API.
- A patient who types another patient's URL (`/patients/<patient2-id>`) gets the API's **404 "Patient not found"**, shown as an ordinary error. The UI has **no special case** for this: it is the same 404 as for a truly missing patient (IDOR defense), so the UI does not reveal that the patient exists.
- Route guards (`<RequirePermission>`) and hidden buttons only spare users dead ends: a patient opening `/patients` sees "Not allowed".

## How /me drives the UI
After login, `MeProvider` loads `GET /api/me` once (TanStack Query, key `['me', sub]`):

```json
{ "name": "Asha Mehta", "username": "doctor1", "roles": ["doctor"],
  "permissions": ["patient:read", "record:read", "record:write"], "patientId": null }
```

- `useMe().can('record:write')` and friends (`src/me/permissions.ts`) answer every UI question. **Components check permissions, never role names**, the same rule the API follows.
- The UI **never decodes the access token to make decisions**. The token is meant for the API; its contents can change (Keycloak mappers), while `/me` is the API's own answer about what this caller may do.
- After login, `/` redirects by permission: `patient:read` → `/patients`, `patient:read:own` → `/my-health`.
- **Display only:** roles pick the header badge colour, and "Dr." is added to the doctor's name. The API stores names without titles (`authorName` is "Asha Mehta").

| Persona | Lands on | Sees |
|---------|----------|------|
| doctor1 | `/patients` | Patient list and detail; **Add note / diagnosis** form; vitals read-only |
| nurse1 | `/patients` | Patient list and detail; **Record vitals** form; records read-only |
| patient1 / patient2 | `/my-health` | Own profile, records and vitals, read-only |

## The API client
`createApiClient()` (`src/api/client.ts`) wraps `fetch`, and `useApi()` binds it to the current session:

- It adds `Authorization: Bearer <access token>`.
- **401:** it calls `signinSilent()` once and retries with the new token. If that fails or the retry is still 401, it calls `signinRedirect()` (and remembers the current page).
- It maps errors to messages:

| Status | Message |
|--------|---------|
| 400 | The API's validation messages |
| 403 | "You don't have permission for this." |
| 404 | The API's message ("Patient not found"), or "Not found." |
| 503 | "Login service unavailable…" |
| Network error | "Cannot reach the MiniCare API" |

The forms validate on the client with the same rules as the API DTOs (`src/lib/validation.ts`): for example, diastolic below systolic, temperature 30–45 °C with one decimal, title ≤ 120 characters. The API still validates on its own.

## Token inspector (DEV only)
In `npm run dev`, a **🔍 Token inspector** button (bottom right, labelled DEV) opens a panel.

- **Left side:** the decoded access-token claims: `iss`, `aud`, `sub`, `azp`, `realm_access.roles` and `exp`, with a live countdown.
- **Right side:** the `/me` roles, permissions and `patientId`.

The side-by-side view makes the point visible: Keycloak only issues **roles**, and the API turns them into **permissions**.

The inspector, the demo persona table on the landing page and the JWT decoder sit behind `import.meta.env.DEV` with dynamic imports. Vite removes them from `npm run build`. A grep of `dist/` for `Passw0rd`, `Token inspector` and `decodeJwtPayload` finds nothing.

## Code map
```
src/
  main.tsx            providers: Auth → QueryClient → Me → Router
  router.tsx          routes (created once, outside React)
  config.ts           reads VITE_* variables, fails fast if one is missing
  auth/               OIDC settings, safe return-to
  api/                fetch wrapper, useApi, query and mutation hooks, DTO types
  me/                 MeProvider, useMe, can()
  components/         layout, header, RequirePermission, patient chart and forms
  pages/              landing, callback, patients, patient detail, my health, not allowed
  dev/                DEV-only token inspector and demo personas
  lib/                validation and formatting
```
