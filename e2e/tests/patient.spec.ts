import { expect, test } from '@playwright/test'
import { API_URL, E2E_TAG, PATIENTS, runId, storageStateFor } from '../support/env.ts'
import { clickLogIn, openPage } from '../support/login.ts'
import { getToken } from '../support/tokens.ts'

// Independent of doctor.spec: create the doctor's diagnosis for patient1 up front, via the API.
const title = `${E2E_TAG} Seasonal allergic rhinitis ${runId()}`

test.beforeAll(async () => {
  const token = await getToken('doctor1')
  const response = await fetch(`${API_URL}/patients/${PATIENTS.P1.id}/records`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'DIAGNOSIS', title, content: 'Sneezing and itchy eyes each spring. Cetirizine 10 mg at night as needed.' }),
  })
  expect(response.status).toBe(201)
})

test.describe('patient1', () => {
  test.use({ storageState: storageStateFor('patient1') })

  test("lands on My health and sees the doctor's diagnosis, read-only", async ({ page }) => {
    await clickLogIn(page)
    await expect(page).toHaveURL(/\/my-health$/)
    await expect(page.getByRole('heading', { name: PATIENTS.P1.name })).toBeVisible()

    const record = page.getByRole('region', { name: 'Medical records' }).locator('article').filter({ hasText: title })
    await expect(record).toBeVisible()
    await expect(record.getByText(/^Dr\. Asha Mehta · /)).toBeVisible()
    await expect(page.getByRole('form')).toHaveCount(0) // no write permissions, no forms
  })

  test('/patients shows "Not allowed"', async ({ page }) => {
    await openPage(page, '/patients')
    await expect(page.getByText('Not allowed')).toBeVisible()
    await expect(page.locator('a[href^="/patients/"]')).toHaveCount(0)
  })

  test("patient2's URL shows \"Patient not found\" (the API's 404, IDOR defense)", async ({ page }) => {
    const apiStatus = page.waitForResponse((r) => r.url() === `${API_URL}/patients/${PATIENTS.P2.id}`)
    await openPage(page, `/patients/${PATIENTS.P2.id}`)
    expect((await apiStatus).status()).toBe(404)
    await expect(page.getByRole('alert')).toHaveText('Patient not found')
    await expect(page.getByText(PATIENTS.P2.name)).toHaveCount(0)
  })
})

test.describe('patient2', () => {
  test.use({ storageState: storageStateFor('patient2') })

  test("sees only their own chart, not patient1's diagnosis", async ({ page }) => {
    await clickLogIn(page)
    await expect(page).toHaveURL(/\/my-health$/)
    await expect(page.getByRole('heading', { name: PATIENTS.P2.name })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Medical records' }).locator('article').first()).toBeVisible()
    await expect(page.getByText(title)).toHaveCount(0)
    await expect(page.getByText(PATIENTS.P1.name)).toHaveCount(0)
  })
})
