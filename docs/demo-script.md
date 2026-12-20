# MiniCare demo script (~10 minutes)

A talk track with exact clicks. Times are a guide.

## Before you start (5 minutes before)
```bash
npm run dev            # API + web (after a one-time npm run setup)
npm run check          # all four lines must be ✅
npm run e2e:cleanup    # removes leftover test rows, so the charts look clean
```

- Use **Chrome**, in a fresh **incognito window** (no old sessions).
- Have a terminal ready in the repo root, with large font.
- Optional: run `npm run test:e2e` once beforehand. A green run is a good backup slide.

---

## 1. The problem (1 min)
- *"Every app that asks for a password becomes a password store, and a breach target. Here the app never sees a password: login happens at Keycloak, a dedicated identity provider, using OAuth 2.0 and OpenID Connect."*
- *"Healthcare also needs least privilege. A nurse records vitals but doesn't write diagnoses. A patient sees their own chart and nobody else's. And the server enforces that, not just the screen."*

## 2. Login as doctor1 and look at PKCE (2 min)
1. Open DevTools (F12) → **Network**. Tick **Preserve log**. Type `openid-connect` in the filter box.
2. Go to **http://localhost:5173** and click **Log in**.
3. Point at the **`auth`** request (to `localhost:8080`). In its query parameters:
   - `response_type=code`, `client_id=minicare-web`
   - `code_challenge=…` and `code_challenge_method=S256`

   *"The browser made a random secret, the code verifier. It sends only its SHA-256 hash."*
4. The address bar now shows **localhost:8080**: Keycloak's page, not ours. Log in as **`doctor1` / `Passw0rd!`**.

   *"The password goes to port 8080 only. Our app on 5173 and our API on 3000 never see it."*
5. Click the **`token`** request (a POST) → **Payload**:
   - `grant_type=authorization_code`, `code=…`
   - `code_verifier=…`, and **no `client_secret`**

   *"A browser can't keep a secret, so PKCE replaces it. Someone who steals the code can't use it without the verifier."*
6. You land on **Patients**. The header shows **Dr. Asha Mehta** and a **doctor** badge. The address bar shows no `?code=`.

## 3. Token inspector (1 min)
1. Click **🔍 Token inspector** (bottom right; marked DEV and left out of production builds).
2. Walk through the left side:
   - `iss`: who issued the token (our Keycloak realm).
   - `aud`: contains `minicare-api`. The API rejects tokens meant for anyone else.
   - `sub`: the stable user id. Patients are linked to their data by it.
   - `azp`: which app asked for the token (`minicare-web`).
   - `realm_access.roles`: `doctor`.
   - `exp`: a live countdown (15 minutes). The app renews it silently before it runs out.
3. Then the right side: *"Keycloak only knows roles. The API turns them into permissions (`patient:read`, `record:write` …) and returns them from `/me`. The UI decides only from these permissions; it never decodes the token to decide anything."*
4. Close the inspector.

## 4. Doctor writes, nurse measures (2 min)
1. As doctor1, type `sharma` in **Search**, then click **Neha Sharma**.
2. **Records** tab → **Add note / diagnosis**:
   - Type **Diagnosis**, Title `Vitamin D deficiency`, Content `25-OH vitamin D 14 ng/mL. Start cholecalciferol weekly.`
   - Click **Save entry**. It appears at the top, signed **Dr. Asha Mehta**.

   *"The author comes from the token. The API rejects a request that tries to set it."*
3. **Vitals** tab: the table is visible, but **there is no form**. Doctors don't record vitals here.
4. Click **Log out**. Click **Log in** and sign in as **`nurse1` / `Passw0rd!`**.
5. Open **Neha Sharma**. **Records** tab: the new diagnosis is visible, but **there is no form**.
6. **Vitals** tab:
   - Enter systolic `110`, diastolic `120`, pulse `72`, temp `36.9`, then click **Save vitals**. The error *"Diastolic must be lower than systolic"* appears, and no request was sent.
   - Fix it: `124 / 81`, pulse `72`, temp `36.9`, SpO₂ `97`, then **Save vitals**. The new row is highlighted as **Latest**, recorded by **Ravi Kulkarni**.
7. **Log out**.

## 5. The patient's view and the IDOR test (2 min)
1. Log in as **`patient1` / `Passw0rd!`**. The app lands on **My health** (Neha Sharma) and shows the doctor's diagnosis and the new vitals, read-only.
2. Change the address bar to patient2's chart:
   ```
   http://localhost:5173/patients/a1000000-0000-4000-8000-000000000002
   ```
   → **"Patient not found"**.

   *"This is an IDOR test: Insecure Direct Object Reference, changing an id in the URL. The API checks that the token's `sub` owns this patient. It answers **404, not 403**: a 403 would confirm the patient exists. Someone else's chart is indistinguishable from a chart that doesn't exist. The UI has no special code for this; it shows the API's answer."*
3. Go to `http://localhost:5173/patients` → **Not allowed** (no `patient:read`).
4. **Log out**, then click **Log in**: Keycloak asks for the password again. *"Logout ended the Keycloak session too, not just the app's."*

## 6. Tamper with a token (1 min)
In the terminal:
```bash
API=http://localhost:3000/api
PAT=$(scripts/get-token.sh patient1)        # DEV-only helper: a real token for patient1

curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $PAT" $API/patients
# → 403   (patients may not list patients)

# Edit the payload: make patient1 a "doctor", keep the original signature
FORGED=$(node -e 'const [h,p,s]=process.argv[1].split(".");const c=JSON.parse(Buffer.from(p,"base64url"));c.realm_access={roles:["doctor"]};console.log([h,Buffer.from(JSON.stringify(c)).toString("base64url"),s].join("."))' "$PAT")

curl -si -H "Authorization: Bearer $FORGED" $API/patients | grep -E '^HTTP|^WWW-Auth|^\{'
# → HTTP/1.1 401 Unauthorized
#   WWW-Authenticate: Bearer realm="minicare", error="invalid_token"
```

*"The signature covers the payload. Change one character and the RS256 check against Keycloak's public key fails. Only Keycloak holds the private key, so nobody can promote themselves."*

## 7. "UI hides, API enforces" (1 min)
The nurse never saw a record form. But what if the nurse skips the UI and calls the API directly?
```bash
NURSE=$(scripts/get-token.sh nurse1)
curl -si -X POST -H "Authorization: Bearer $NURSE" -H 'Content-Type: application/json' \
  -d '{"type":"DIAGNOSIS","title":"Nurse tries to diagnose","content":"Should be refused"}' \
  $API/patients/a1000000-0000-4000-8000-000000000001/records | grep -E '^HTTP|^\{'
# → HTTP/1.1 403 Forbidden
#   {"message":"Insufficient permissions","error":"Forbidden","statusCode":403}
```

*"Hiding the button is a convenience. The API's permission guard is the security. Every route must declare its rule, and `npm test` fails if one doesn't."*

To show the whole proof table (about 40 requests, every persona against every endpoint, in under a second):
```bash
npm --prefix e2e test -- --project=api
```

## 8. Wrap-up (1 min)
- **Standards, not custom code:** OAuth 2.0, OpenID Connect, PKCE and signed JWTs (RS256 and JWKS).
- **Provider-swappable:** the app knows an issuer URL, a client id and an audience. Moving to Auth0, Okta or Azure AD (Entra ID) is a configuration change plus mapping roles to the same claim. The permission and ownership code stays the same.
- **Defense in depth:** token validation, then permission, then ownership (404 against IDOR). Writes are append-only and authorship comes from the token.
- **Proven by tests:** unit tests, API e2e tests, and Playwright running all four personas through the real login.
- **Honest scope:** a POC. [production-gaps.md](production-gaps.md) lists what a real deployment adds (HTTPS, a backend-for-frontend, MFA, an audit trail …).

---

## If something breaks during the demo
| Symptom | Fix |
|---------|-----|
| Anything at all | `npm run check`: it names the broken service and the fix. |
| Keycloak page shows "Invalid parameter: redirect_uri" | The web app isn't on port **5173**. Free the port and restart `npm run dev` (Vite refuses other ports on purpose). |
| Red banner "Login service unavailable" / API returns 503 | Keycloak is down or still starting. `docker compose up -d keycloak`, wait ~20 s, reload. |
| "Cannot reach the MiniCare API" | The API stopped. Look at the `[api]` lines in the `npm run dev` terminal, then restart it. |
| Logged in as the wrong persona, or it skips the login form | Click **Log out**, or open a new incognito window. |
| curl returns 401 when it shouldn't | Tokens expire after 15 minutes. Run `scripts/get-token.sh <user>` again. |
| Charts cluttered with old demo or test entries | `npm run e2e:cleanup` removes test rows. For seed data only, stop and ask: `npm --prefix apps/api run db:reset` wipes the database. |
| Token inspector missing | It only exists in dev mode (`npm run dev`), not in a production build. |
| Everything is broken | `docker compose down && npm run setup && npm run dev` (about 1 minute; keeps the database). |
