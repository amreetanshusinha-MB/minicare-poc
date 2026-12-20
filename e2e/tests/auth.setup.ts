import { test as setup } from '@playwright/test'
import { PERSONAS, storageStateFor, type Persona } from '../support/env.ts'
import { loginViaKeycloak } from '../support/login.ts'

// Log each persona in once through the real Keycloak form, then save the
// Keycloak SSO cookies. Specs reuse them, so later logins skip the form.
for (const persona of Object.keys(PERSONAS) as Persona[]) {
  setup(`log in ${persona} via Keycloak`, async ({ page }) => {
    await loginViaKeycloak(page, persona)
    await page.context().storageState({ path: storageStateFor(persona) })
  })
}
