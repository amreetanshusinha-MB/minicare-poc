/** URLs, personas and seeded ids shared by all e2e tests. */

export const WEB_URL = process.env.WEB_URL ?? 'http://localhost:5173'
export const API_URL = process.env.API_URL ?? 'http://localhost:3000/api'
export const KEYCLOAK_URL = process.env.KEYCLOAK_URL ?? 'http://localhost:8080'
export const ISSUER = `${KEYCLOAK_URL}/realms/minicare`

export const PASSWORD = 'Passw0rd!'

export const PERSONAS = {
  doctor1: { sub: '11111111-1111-4111-8111-111111111111', name: 'Asha Mehta' },
  nurse1: { sub: '22222222-2222-4222-8222-222222222222', name: 'Ravi Kulkarni' },
  patient1: { sub: '33333333-3333-4333-8333-333333333331', name: 'Neha Sharma' },
  patient2: { sub: '33333333-3333-4333-8333-333333333332', name: 'Arjun Verma' },
} as const
export type Persona = keyof typeof PERSONAS

/** Saved Keycloak session (SSO cookies) per persona, written by tests/auth.setup.ts. */
export const storageStateFor = (persona: Persona) => `.auth/${persona}.json`

/** Seeded patients (apps/api/prisma/seed.ts). */
export const PATIENTS = {
  P1: { id: 'a1000000-0000-4000-8000-000000000001', name: 'Neha Sharma' }, // patient1
  P2: { id: 'a1000000-0000-4000-8000-000000000002', name: 'Arjun Verma' }, // patient2
  P3: { id: 'a1000000-0000-4000-8000-000000000003', name: 'Priya Nair' }, // no login
  P4: { id: 'a1000000-0000-4000-8000-000000000004', name: 'Rohan Deshpande' }, // no login
} as const

/**
 * Every row a test creates carries a tag, so cleanup can delete exactly those rows:
 * - records: title starts with "[e2e]"
 * - vitals: this exact (clinically odd, but valid) combination
 */
export const E2E_TAG = '[e2e]'
export const E2E_VITALS = { systolic: 177, diastolic: 77, pulse: 77, temperatureC: 37.7, spo2: 77 } as const

/** A short id per run, so a test only looks for the rows it created itself. */
export const runId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
