import { cleanupE2eData } from './cleanup.ts'
import { ISSUER } from './env.ts'

/** Fail fast with a hint if the infrastructure is down, and remove leftovers of an interrupted run. */
export default async function globalSetup(): Promise<void> {
  const discovery = `${ISSUER}/.well-known/openid-configuration`
  const ok = await fetch(discovery).then((r) => r.ok, () => false)
  if (!ok) {
    throw new Error(`Keycloak realm not reachable at ${discovery}. Run: docker compose up -d (or npm run setup)`)
  }
  try {
    const deleted = await cleanupE2eData()
    if (deleted.records || deleted.vitals) {
      console.log(`[e2e] removed leftovers: ${deleted.records} record(s), ${deleted.vitals} vitals row(s)`)
    }
  } catch (error) {
    throw new Error(`Postgres not reachable (${String(error)}). Run: docker compose up -d (or npm run setup)`)
  }
}
