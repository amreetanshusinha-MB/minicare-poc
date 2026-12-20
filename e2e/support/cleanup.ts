import { readFileSync } from 'node:fs'
import { parse } from 'dotenv'
import pg from 'pg'
import { E2E_TAG, E2E_VITALS, PERSONAS } from './env.ts'

/** DATABASE_URL from the environment, else from apps/api/.env (same DB the API uses). */
function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL
  const file = new URL('../../apps/api/.env', import.meta.url)
  const url = parse(readFileSync(file)).DATABASE_URL
  if (!url) throw new Error('DATABASE_URL not found in the environment or apps/api/.env')
  return url
}

/**
 * Deletes ONLY rows created by e2e tests (see E2E_TAG / E2E_VITALS), never seed data.
 * Also narrowed to the persona that creates them. Never resets the database.
 */
export async function cleanupE2eData(): Promise<{ records: number; vitals: number }> {
  const client = new pg.Client({ connectionString: databaseUrl() })
  await client.connect()
  try {
    const records = await client.query(
      `DELETE FROM medical_records WHERE title LIKE $1 AND "authorId" = $2`,
      [`${E2E_TAG}%`, PERSONAS.doctor1.sub],
    )
    const v = E2E_VITALS
    const vitals = await client.query(
      `DELETE FROM vital_signs
        WHERE systolic = $1 AND diastolic = $2 AND pulse = $3 AND "temperatureC" = $4 AND spo2 = $5
          AND "recordedById" = $6`,
      [v.systolic, v.diastolic, v.pulse, v.temperatureC, v.spo2, PERSONAS.nurse1.sub],
    )
    return { records: records.rowCount ?? 0, vitals: vitals.rowCount ?? 0 }
  } finally {
    await client.end()
  }
}
