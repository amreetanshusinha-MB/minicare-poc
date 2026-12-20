# What a real deployment would add

MiniCare is a proof of concept. It is built to show the flows clearly, not to hold real patient data. This is an honest list of what a production system needs, each with the reason.

## Transport and infrastructure
- **HTTPS everywhere** (browser, API, Keycloak, database). Tokens and health data travel in every request; over plain HTTP anyone on the network can read or replay them.
- **Keycloak in production mode** (`start`, not `start-dev`), with its own PostgreSQL, backups and at least two nodes. Dev mode keeps users in an embedded H2 file and has no HA; if the identity provider is down, nobody can log in.
- **Secrets management** (Vault, AWS Secrets Manager, Kubernetes secrets …) instead of `.env` files. Secrets need access control, rotation and an audit trail; files on disk have none of these.
- **Data encryption at rest** (database, backups, disks). Stolen disks or snapshots must not expose patient records.
- **Rate limiting** on the API and Keycloak's login (Keycloak's brute-force detection, plus a gateway or WAF). This limits password guessing, token abuse and scraping.

## Tokens and sessions
- **A backend-for-frontend (BFF)**, so tokens never reach the browser. Today the tokens sit in sessionStorage, where any XSS bug can read them. A BFF keeps them server-side behind an `HttpOnly` cookie (see [frontend.md](frontend.md)).
- **Refresh token rotation and short access-token lifetimes** (e.g. 5 minutes). A leaked token is then useful only briefly, and reuse of a rotated refresh token reveals theft.
- **Remove the `minicare-dev-cli` client.** It uses the password grant (removed in OAuth 2.1) only so tests and curl can get tokens; in production it is a way around MFA and the login page.

## Identity and access
- **MFA for clinical staff** (TOTP or WebAuthn, enforced by a Keycloak flow). A phished password alone must not open patient records.
- **Consent and break-glass access** for emergencies. Real clinics need controlled, time-limited, heavily audited access outside the normal rules, for example an ER doctor treating an unconscious patient.
- **Fine-grained authorization when the rules grow:** Keycloak Authorization Services or a policy engine (OPA, Cedar). Rules like "treating doctor only", "same ward" or "shift hours" don't fit in a role-to-permission map. A policy engine keeps them reviewable and testable in one place.

## Audit and compliance
- **A persistent, tamper-evident audit log** (append-only store, hash-chained or WORM storage, shipped off the host) of who read and wrote which patient's data. Healthcare law requires access trails; today we only have application logs, which can be lost or edited.
- **HIPAA / DPDP (India) compliance review**, covering data minimisation, retention and deletion, breach notification, data residency and agreements with processors. Following the regulations is a legal requirement, not an option, and it shapes the architecture.
