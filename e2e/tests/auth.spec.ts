import { expect, test } from '@playwright/test'
import { KEYCLOAK_URL, PASSWORD, WEB_URL } from '../support/env.ts'
import { loginViaKeycloak, submitKeycloakLogin } from '../support/login.ts'

// No saved session: these tests exercise the login and logout flow itself.
test.use({ storageState: { cookies: [], origins: [] } })

const AUTHORIZE = `${KEYCLOAK_URL}/realms/minicare/protocol/openid-connect/auth`
const TOKEN = `${KEYCLOAK_URL}/realms/minicare/protocol/openid-connect/token`

test('an unauthenticated visitor sees the landing page; protected pages redirect to Keycloak', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'MiniCare' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Log out' })).toHaveCount(0)

  await page.goto('/patients')
  await expect(page).toHaveURL(new RegExp(`^${AUTHORIZE}`))
  await expect(page.locator('#username')).toBeVisible()
})

test('login uses Authorization Code + PKCE (S256); the password only goes to Keycloak', async ({ page }) => {
  const passwordPosts: string[] = []
  page.on('request', (request) => {
    const values = [...new URLSearchParams(request.postData() ?? '').values()]
    if (values.includes(PASSWORD) || request.postData()?.includes(PASSWORD)) passwordPosts.push(new URL(request.url()).origin)
  })

  await page.goto('/')
  const authorizeRequest = page.waitForRequest((r) => r.url().startsWith(AUTHORIZE))
  await page.getByRole('button', { name: 'Log in' }).click()
  const authorize = new URL((await authorizeRequest).url())

  expect(authorize.searchParams.get('client_id')).toBe('minicare-web')
  expect(authorize.searchParams.get('response_type')).toBe('code')
  expect(authorize.searchParams.get('redirect_uri')).toBe(`${WEB_URL}/callback`)
  expect(authorize.searchParams.get('code_challenge_method')).toBe('S256')
  expect(authorize.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/) // BASE64URL(SHA-256)

  const tokenRequest = page.waitForRequest((r) => r.url() === TOKEN && r.method() === 'POST')
  await submitKeycloakLogin(page, 'doctor1')
  const tokenBody = new URLSearchParams((await tokenRequest).postData() ?? '')

  expect(tokenBody.get('grant_type')).toBe('authorization_code')
  expect(tokenBody.get('code_verifier')).toMatch(/^[A-Za-z0-9._~-]{43,128}$/)
  expect(tokenBody.has('client_secret')).toBe(false) // public client: no secret in the browser

  await expect(page).toHaveURL(`${WEB_URL}/patients`) // ?code&state removed after the callback
  expect(passwordPosts).toEqual([KEYCLOAK_URL])
})

test('logout ends the Keycloak session: logging in again shows the login form', async ({ page }) => {
  await loginViaKeycloak(page, 'nurse1')
  await expect(page.getByText('Ravi Kulkarni')).toBeVisible()

  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(`${WEB_URL}/`)
  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible()
  const storedUsers = await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('oidc.user')))
  expect(storedUsers).toEqual([])

  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL(new RegExp(`^${KEYCLOAK_URL}/`))
  await expect(page.locator('#username')).toBeVisible() // no SSO session left: credentials required
})
