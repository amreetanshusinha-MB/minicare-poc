import { expect, test } from '@playwright/test'
import { E2E_TAG, PATIENTS, runId, storageStateFor } from '../support/env.ts'
import { clickLogIn, openPage } from '../support/login.ts'

test.use({ storageState: storageStateFor('doctor1') })

const patientLinks = (page: import('@playwright/test').Page) => page.locator('a[href^="/patients/"]')

test('doctor lands on Patients and sees all 4 patients', async ({ page }) => {
  await clickLogIn(page)
  await expect(page).toHaveURL(/\/patients$/)
  await expect(page.getByRole('heading', { name: 'Patients' })).toBeVisible()
  await expect(page.getByText('Dr. Asha Mehta')).toBeVisible()
  await expect(page.getByText('doctor', { exact: true })).toBeVisible()

  await expect(patientLinks(page)).toHaveCount(4)
  for (const { name } of Object.values(PATIENTS)) {
    await expect(patientLinks(page).filter({ hasText: name })).toBeVisible()
  }
})

test('patient search filters the list', async ({ page }) => {
  await openPage(page, '/patients')
  await expect(patientLinks(page)).toHaveCount(4)

  await page.getByLabel('Search').fill('sharma')
  await expect(patientLinks(page)).toHaveCount(1)
  await expect(patientLinks(page)).toContainText('Neha Sharma')

  await page.getByLabel('Search').fill('nobody-by-this-name')
  await expect(page.getByText('No patients match')).toBeVisible()
  await expect(patientLinks(page)).toHaveCount(0)
})

test('doctor adds a DIAGNOSIS and cannot see the vitals form', async ({ page }) => {
  const title = `${E2E_TAG} Vitamin D deficiency ${runId()}`
  await openPage(page, `/patients/${PATIENTS.P1.id}`)
  await expect(page.getByRole('heading', { name: PATIENTS.P1.name })).toBeVisible()

  const form = page.getByRole('form', { name: 'Add note or diagnosis' })
  await form.getByLabel('Type').selectOption('DIAGNOSIS')
  await form.getByLabel('Title').fill(title)
  await form.getByLabel('Content').fill('25-OH vitamin D 14 ng/mL. Start cholecalciferol 60,000 IU weekly for 8 weeks.')
  await form.getByRole('button', { name: 'Save entry' }).click()
  await expect(form.getByText('Saved.')).toBeVisible()

  const record = page.getByRole('region', { name: 'Medical records' }).locator('article').filter({ hasText: title })
  await expect(record).toBeVisible()
  await expect(record.getByText('Diagnosis', { exact: true })).toBeVisible()
  await expect(record.getByText(/^Dr\. Asha Mehta · /)).toBeVisible() // author comes from the token

  await page.getByRole('tab', { name: 'Vitals' }).click()
  await expect(page.getByText('Latest')).toBeVisible() // vitals are readable…
  await expect(page.getByRole('form', { name: 'Record vitals' })).toHaveCount(0) // …but not writable
})
