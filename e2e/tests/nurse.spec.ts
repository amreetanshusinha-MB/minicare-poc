import { expect, test, type Page } from '@playwright/test'
import { E2E_VITALS, PATIENTS, storageStateFor } from '../support/env.ts'
import { clickLogIn, openPage } from '../support/login.ts'

test.use({ storageState: storageStateFor('nurse1') })

// Nurse tests write to Priya Nair (P3) so the "Latest" row is theirs alone.
const P3 = PATIENTS.P3

async function fillVitals(page: Page, v: Record<string, string>) {
  for (const [field, value] of Object.entries(v)) await page.locator(`#vitals-${field}`).fill(value)
}

test('nurse lands on Patients', async ({ page }) => {
  await clickLogIn(page)
  await expect(page).toHaveURL(/\/patients$/)
  await expect(page.getByText('Ravi Kulkarni')).toBeVisible()
  await expect(page.getByText('nurse', { exact: true })).toBeVisible()
  await expect(page.locator('a[href^="/patients/"]')).toHaveCount(4)
})

test('nurse cannot see the record form', async ({ page }) => {
  await openPage(page, `/patients/${P3.id}`)
  await expect(page.getByRole('region', { name: 'Medical records' }).locator('article').first()).toBeVisible()
  await expect(page.getByRole('form', { name: 'Add note or diagnosis' })).toHaveCount(0)
})

test('invalid vitals are blocked client-side (no request sent)', async ({ page }) => {
  const posts: string[] = []
  page.on('request', (r) => r.method() === 'POST' && r.url().includes('/vitals') && posts.push(r.url()))

  await openPage(page, `/patients/${P3.id}`)
  await page.getByRole('tab', { name: 'Vitals' }).click()
  const form = page.getByRole('form', { name: 'Record vitals' })

  await fillVitals(page, { systolic: '110', diastolic: '120', pulse: '72', temperatureC: '36.8' })
  await form.getByRole('button', { name: 'Save vitals' }).click()
  await expect(form.getByText('Diastolic must be lower than systolic')).toBeVisible()

  await fillVitals(page, { diastolic: '70', temperatureC: '36.85' })
  await form.getByRole('button', { name: 'Save vitals' }).click()
  await expect(form.getByText('Temperature must be like 36.8 (one decimal)')).toBeVisible()

  expect(posts).toEqual([])
})

test('nurse records vitals; the new entry is the highlighted latest row', async ({ page }) => {
  const v = E2E_VITALS
  await openPage(page, `/patients/${P3.id}`)
  await page.getByRole('tab', { name: 'Vitals' }).click()
  const form = page.getByRole('form', { name: 'Record vitals' })

  await fillVitals(page, {
    systolic: String(v.systolic), diastolic: String(v.diastolic), pulse: String(v.pulse),
    temperatureC: String(v.temperatureC), spo2: String(v.spo2),
  })
  await form.getByRole('button', { name: 'Save vitals' }).click()
  await expect(form.getByText('Vitals recorded.')).toBeVisible()

  const latest = page.locator('tbody tr').first()
  await expect(latest).toContainText('Latest')
  await expect(latest).toContainText(`${v.systolic}/${v.diastolic}`)
  await expect(latest).toContainText(`${v.temperatureC} °C`)
  await expect(latest).toContainText('Ravi Kulkarni') // recorder comes from the token
})
