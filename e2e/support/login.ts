import { expect, type Page } from '@playwright/test'
import { KEYCLOAK_URL, PASSWORD, WEB_URL, type Persona } from './env.ts'

/** Fills in Keycloak's own login page (the app never sees the password). */
export async function submitKeycloakLogin(page: Page, username: Persona): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`^${KEYCLOAK_URL}/realms/minicare/`))
  await page.locator('#username').fill(username)
  await page.locator('#password').fill(PASSWORD)
  await page.locator('#kc-login').click()
}

/**
 * Full login from the landing page through the real Keycloak login form.
 * Resolves once the app has handled /callback and shown the persona's home page.
 */
export async function loginViaKeycloak(page: Page, username: Persona): Promise<void> {
  await page.goto('/')
  await page.getByRole('button', { name: 'Log in' }).click()
  await submitKeycloakLogin(page, username)
  await expect(page).toHaveURL(new RegExp(`^${WEB_URL}/(patients|my-health)$`))
}

/**
 * Logs in with a saved Keycloak session (storageState holds the SSO cookies):
 * the app redirects to Keycloak, which answers without a login form.
 * The app's own tokens live in sessionStorage, so every new page does this round trip.
 */
export async function clickLogIn(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL(new RegExp(`^${WEB_URL}/(patients|my-health)$`))
}

/** Opens a protected page; the app logs in silently via the saved SSO session first. */
export async function openPage(page: Page, path: string): Promise<void> {
  await page.goto(path)
  await expect(page).toHaveURL(`${WEB_URL}${path}`)
}
