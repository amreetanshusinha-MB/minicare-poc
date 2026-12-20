import { describe, expect, it, vi } from 'vitest'
import { ApiError, createApiClient, type ApiClientDeps } from './client'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function setup(responses: Response[], overrides: Partial<ApiClientDeps> = {}) {
  const fetchFn = vi.fn<typeof fetch>()
  for (const r of responses) fetchFn.mockResolvedValueOnce(r)
  const deps = {
    baseUrl: 'http://api.test/api',
    getAccessToken: () => 'old-token',
    renewToken: vi.fn(async () => 'new-token' as string | undefined),
    redirectToLogin: vi.fn(),
    fetchFn,
    ...overrides,
  }
  const authHeaderOf = (call: number) =>
    (fetchFn.mock.calls[call]?.[1]?.headers as Record<string, string> | undefined)?.Authorization
  return { api: createApiClient(deps), deps, fetchFn, authHeaderOf }
}

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(() => undefined, (e: unknown) => e)
  if (!(error instanceof ApiError)) throw new Error(`expected ApiError, got ${String(error)}`)
  return error
}

describe('API client', () => {
  it('sends the access token as a Bearer header and returns JSON', async () => {
    const { api, fetchFn, authHeaderOf } = setup([json(200, { ok: true })])
    await expect(api('/me')).resolves.toEqual({ ok: true })
    expect(fetchFn.mock.calls[0]?.[0]).toBe('http://api.test/api/me')
    expect(authHeaderOf(0)).toBe('Bearer old-token')
  })

  it('sends JSON bodies for POST', async () => {
    const { api, fetchFn } = setup([json(201, { id: 'x' })])
    await api('/patients/p/records', { method: 'POST', body: { title: 't' } })
    const init = fetchFn.mock.calls[0]?.[1] ?? {}
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"title":"t"}')
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' })
  })

  describe('401', () => {
    it('renews silently once and retries with the new token', async () => {
      const { api, deps, authHeaderOf } = setup([json(401, {}), json(200, { ok: true })])
      await expect(api('/me')).resolves.toEqual({ ok: true })
      expect(deps.renewToken).toHaveBeenCalledTimes(1)
      expect(authHeaderOf(1)).toBe('Bearer new-token')
      expect(deps.redirectToLogin).not.toHaveBeenCalled()
    })

    it('redirects to login if the retry is still 401', async () => {
      const { api, deps, fetchFn } = setup([json(401, {}), json(401, {})])
      expect((await errorOf(api('/me'))).status).toBe(401)
      expect(fetchFn).toHaveBeenCalledTimes(2)
      expect(deps.redirectToLogin).toHaveBeenCalledTimes(1)
    })

    it('redirects to login without retrying if silent renew fails', async () => {
      const { api, deps, fetchFn } = setup([json(401, {})], { renewToken: vi.fn(async () => undefined) })
      await errorOf(api('/me'))
      expect(fetchFn).toHaveBeenCalledTimes(1)
      expect(deps.redirectToLogin).toHaveBeenCalledTimes(1)
    })
  })

  it('403 → permission message (no renew, no redirect)', async () => {
    const { api, deps } = setup([json(403, { message: 'Insufficient permissions' })])
    const error = await errorOf(api('/patients'))
    expect(error).toMatchObject({ status: 403, message: "You don't have permission for this." })
    expect(deps.renewToken).not.toHaveBeenCalled()
    expect(deps.redirectToLogin).not.toHaveBeenCalled()
  })

  it('404 → the API message as-is ("Patient not found")', async () => {
    const { api } = setup([json(404, { message: 'Patient not found', statusCode: 404 })])
    expect(await errorOf(api('/patients/x'))).toMatchObject({ status: 404, message: 'Patient not found' })
  })

  it('404 without a message → "Not found."', async () => {
    const { api } = setup([new Response('', { status: 404 })])
    expect((await errorOf(api('/nope'))).message).toBe('Not found.')
  })

  it('400 → validation messages from the API', async () => {
    const messages = ['diastolic must be less than systolic', 'pulse must not be less than 20']
    const { api } = setup([json(400, { message: messages, statusCode: 400 })])
    const error = await errorOf(api('/patients/x/vitals', { method: 'POST', body: {} }))
    expect(error.status).toBe(400)
    expect(error.details).toEqual(messages)
    expect(error.message).toContain('diastolic must be less than systolic')
  })

  it('503 → login service unavailable', async () => {
    const { api } = setup([json(503, { message: 'Authorization server unavailable' })])
    expect((await errorOf(api('/me'))).message).toBe('Login service unavailable. Please try again shortly.')
  })

  it('network failure → a clear message', async () => {
    const { api } = setup([], { fetchFn: vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')) })
    expect(await errorOf(api('/me'))).toMatchObject({ status: 0, message: expect.stringContaining('Cannot reach') })
  })
})
