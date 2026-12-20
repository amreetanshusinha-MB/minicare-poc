import { cleanupE2eData } from './cleanup.ts'

/** Delete every tagged row the run created, so the next run (and the demo) starts from seed data. */
export default async function globalTeardown(): Promise<void> {
  const deleted = await cleanupE2eData()
  console.log(`[e2e] cleanup: deleted ${deleted.records} record(s) and ${deleted.vitals} vitals row(s)`)
}
