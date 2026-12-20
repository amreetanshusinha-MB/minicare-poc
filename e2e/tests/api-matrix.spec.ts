import { expect, test } from '@playwright/test'
import { API_URL, E2E_TAG, E2E_VITALS, PATIENTS, type Persona } from '../support/env.ts'
import { getToken, tamperPayload } from '../support/tokens.ts'

/**
 * The demo's "proof table": every persona against every endpoint, at the HTTP level.
 * Tokens come from Keycloak (minicare-dev-cli password grant, DEV ONLY); no browser.
 * The UI only hides things; these are the answers the API actually enforces.
 */

const { P1, P2, P3, P4 } = PATIENTS
const MISSING = 'a1000000-0000-4000-8000-0000000000ff' // valid UUID, no such patient

type Caller = Persona | 'anonymous' | 'tampered' | 'garbage'
interface Row { caller: Caller; method: 'GET' | 'POST'; path: string; body?: unknown; status: number; why: string }

const record = { type: 'NOTE', title: `${E2E_TAG} matrix note`, content: 'Created by the e2e API matrix.' }
const vitals = { ...E2E_VITALS }

const matrix: Row[] = [
  // ── No token / bad token: 401 before any permission check ────────────────
  { caller: 'anonymous', method: 'GET', path: '/health', status: 200, why: 'public route' },
  { caller: 'anonymous', method: 'GET', path: '/me', status: 401, why: 'no token' },
  { caller: 'anonymous', method: 'GET', path: '/patients', status: 401, why: 'no token' },
  { caller: 'anonymous', method: 'POST', path: `/patients/${P4.id}/vitals`, body: vitals, status: 401, why: '401 comes before 403' },
  { caller: 'garbage', method: 'GET', path: '/me', status: 401, why: 'not a JWT' },
  { caller: 'tampered', method: 'GET', path: '/patients', status: 401, why: 'patient token, roles edited to doctor: signature fails' },

  // ── doctor1: patient:read, record:read, record:write ─────────────────────
  { caller: 'doctor1', method: 'GET', path: '/me', status: 200, why: 'any authenticated user' },
  { caller: 'doctor1', method: 'GET', path: '/patients', status: 200, why: 'patient:read' },
  { caller: 'doctor1', method: 'GET', path: '/patients/me', status: 403, why: 'needs patient:read:own' },
  { caller: 'doctor1', method: 'GET', path: `/patients/${P3.id}`, status: 200, why: 'patient:read (any patient)' },
  { caller: 'doctor1', method: 'GET', path: `/patients/${MISSING}`, status: 404, why: 'no such patient' },
  { caller: 'doctor1', method: 'GET', path: '/patients/not-a-uuid', status: 400, why: 'ParseUUIDPipe' },
  { caller: 'doctor1', method: 'GET', path: `/patients/${P1.id}/records`, status: 200, why: 'record:read' },
  { caller: 'doctor1', method: 'GET', path: `/patients/${P1.id}/vitals`, status: 200, why: 'vitals are part of the record' },
  { caller: 'doctor1', method: 'POST', path: `/patients/${P4.id}/records`, body: record, status: 201, why: 'record:write' },
  { caller: 'doctor1', method: 'POST', path: `/patients/${P4.id}/records`, body: { ...record, authorId: 'someone-else' }, status: 400, why: 'author comes from the token, never the body' },
  { caller: 'doctor1', method: 'POST', path: `/patients/${P4.id}/records`, body: { ...record, title: '' }, status: 400, why: 'validation' },
  { caller: 'doctor1', method: 'POST', path: `/patients/${MISSING}/records`, body: record, status: 404, why: 'no such patient' },
  { caller: 'doctor1', method: 'POST', path: `/patients/${P4.id}/vitals`, body: vitals, status: 403, why: 'needs vitals:write' },

  // ── nurse1: patient:read, record:read, vitals:write ──────────────────────
  { caller: 'nurse1', method: 'GET', path: '/patients', status: 200, why: 'patient:read' },
  { caller: 'nurse1', method: 'GET', path: '/patients/me', status: 403, why: 'needs patient:read:own' },
  { caller: 'nurse1', method: 'GET', path: `/patients/${P2.id}/records`, status: 200, why: 'record:read' },
  { caller: 'nurse1', method: 'POST', path: `/patients/${P4.id}/vitals`, body: vitals, status: 201, why: 'vitals:write' },
  { caller: 'nurse1', method: 'POST', path: `/patients/${P4.id}/vitals`, body: { ...vitals, systolic: 120, diastolic: 130 }, status: 400, why: 'diastolic must be < systolic' },
  { caller: 'nurse1', method: 'POST', path: `/patients/${P4.id}/records`, body: record, status: 403, why: 'needs record:write' },

  // ── patient1: patient:read:own, record:read:own (owns P1) ────────────────
  { caller: 'patient1', method: 'GET', path: '/me', status: 200, why: 'any authenticated user' },
  { caller: 'patient1', method: 'GET', path: '/patients', status: 403, why: 'needs patient:read' },
  { caller: 'patient1', method: 'GET', path: '/patients/me', status: 200, why: 'own profile' },
  { caller: 'patient1', method: 'GET', path: `/patients/${P1.id}`, status: 200, why: 'own patient' },
  { caller: 'patient1', method: 'GET', path: `/patients/${P1.id}/records`, status: 200, why: 'own records' },
  { caller: 'patient1', method: 'GET', path: `/patients/${P1.id}/vitals`, status: 200, why: 'own vitals' },
  { caller: 'patient1', method: 'GET', path: `/patients/${P2.id}`, status: 404, why: "someone else's: same 404 as missing (IDOR)" },
  { caller: 'patient1', method: 'GET', path: `/patients/${P2.id}/records`, status: 404, why: "someone else's records" },
  { caller: 'patient1', method: 'GET', path: `/patients/${P3.id}/vitals`, status: 404, why: "someone else's vitals" },
  { caller: 'patient1', method: 'POST', path: `/patients/${P1.id}/records`, body: record, status: 403, why: 'needs record:write, even on own chart' },
  { caller: 'patient1', method: 'POST', path: `/patients/${P1.id}/vitals`, body: vitals, status: 403, why: 'needs vitals:write' },

  // ── patient2 (owns P2) ───────────────────────────────────────────────────
  { caller: 'patient2', method: 'GET', path: '/patients/me', status: 200, why: 'own profile' },
  { caller: 'patient2', method: 'GET', path: `/patients/${P1.id}`, status: 404, why: "patient1's chart (IDOR)" },
]

const tokens = new Map<Caller, string>()

test.beforeAll(async () => {
  for (const persona of ['doctor1', 'nurse1', 'patient1', 'patient2'] as const) {
    tokens.set(persona, await getToken(persona))
  }
  tokens.set('tampered', tamperPayload(tokens.get('patient1')!, (claims) => {
    claims.realm_access = { roles: ['doctor'] }
  }))
  tokens.set('garbage', 'not-a-jwt')
})

/** Readable test titles: patient ids become P1…P4. */
const label = (path: string) =>
  Object.entries({ ...Object.fromEntries(Object.entries(PATIENTS).map(([k, p]) => [p.id, k])), [MISSING]: '<missing>' })
    .reduce((text, [id, name]) => text.replace(id, name), path)

for (const row of matrix) {
  test(`${row.caller.padEnd(9)} ${row.method.padEnd(4)} ${label(row.path)} → ${row.status} (${row.why})`, async ({ request }) => {
    const token = tokens.get(row.caller)
    const response = await request.fetch(`${API_URL}${row.path}`, {
      method: row.method,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      data: row.body,
    })
    expect(response.status(), await response.text()).toBe(row.status)
    if (row.status === 401) {
      expect(response.headers()['www-authenticate']).toMatch(/^Bearer realm="minicare"/)
    }
  })
}

test('the tampered token really only differs in its payload', () => {
  const [h1, , s1] = tokens.get('patient1')!.split('.')
  const [h2, p2, s2] = tokens.get('tampered')!.split('.')
  expect([h2, s2]).toEqual([h1, s1])
  expect(JSON.parse(Buffer.from(p2, 'base64url').toString()).realm_access.roles).toEqual(['doctor'])
})

test('/me of patient1 resolves the linked patient; staff have none', async ({ request }) => {
  const me = async (persona: Persona) =>
    (await request.get(`${API_URL}/me`, { headers: { Authorization: `Bearer ${tokens.get(persona)}` } })).json()
  expect(await me('patient1')).toMatchObject({ roles: ['patient'], permissions: ['patient:read:own', 'record:read:own'], patientId: P1.id })
  expect(await me('doctor1')).toMatchObject({ roles: ['doctor'], patientId: null })
})
