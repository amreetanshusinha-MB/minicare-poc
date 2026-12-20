// CLI: npm run cleanup (in e2e/) or npm run e2e:cleanup (repo root).
// Removes leftover e2e rows, e.g. after an interrupted run.
import { cleanupE2eData } from './cleanup.ts'

const deleted = await cleanupE2eData()
console.log(`e2e cleanup: deleted ${deleted.records} record(s) and ${deleted.vitals} vitals row(s)`)
