/** An API failure with a user-facing message. `details` holds 400 validation messages. */
export class ApiError extends Error {
  readonly status: number
  readonly details: string[]

  constructor(status: number, message: string, details: string[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

export interface ApiClientDeps {
  baseUrl: string
  /** Current access token, if logged in. */
  getAccessToken: () => string | undefined
  /** Try to get a fresh token silently (refresh token). Resolves undefined on failure. */
  renewToken: () => Promise<string | undefined>
  /** Full login redirect (session is gone). */
  redirectToLogin: () => void | Promise<void>
  fetchFn?: typeof fetch
}

export interface RequestOptions {
  method?: 'GET' | 'POST'
  body?: unknown
  signal?: AbortSignal
}

export type ApiClient = <T>(path: string, options?: RequestOptions) => Promise<T>

/**
 * fetch wrapper: adds the Bearer token, retries once after a silent renew on
 * 401, and turns error responses into ApiError with a friendly message.
 */
export function createApiClient(deps: ApiClientDeps): ApiClient {
  const fetchFn = deps.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args))

  async function send(path: string, options: RequestOptions, token: string | undefined): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    if (options.body !== undefined) headers['Content-Type'] = 'application/json'
    try {
      return await fetchFn(`${deps.baseUrl}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: options.signal,
      })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error
      throw new ApiError(0, 'Cannot reach the MiniCare API. Is it running?')
    }
  }

  return async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    let response = await send(path, options, deps.getAccessToken())

    if (response.status === 401) {
      const renewed = await deps.renewToken().catch(() => undefined)
      if (renewed) response = await send(path, options, renewed)
      if (response.status === 401) {
        await deps.redirectToLogin()
        throw new ApiError(401, 'Your session has expired. Redirecting to login…')
      }
    }

    if (!response.ok) throw await toApiError(response)
    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  }
}

/** Map an error response to a message for the user (API body is NestJS's {message, error, statusCode}). */
export async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => ({}))) as { message?: unknown }
  const messages = ([] as unknown[]).concat(body.message ?? []).filter((m): m is string => typeof m === 'string')

  switch (response.status) {
    case 400:
      return new ApiError(400, messages.length ? messages.join('. ') : 'The request was invalid.', messages)
    case 403:
      return new ApiError(403, "You don't have permission for this.")
    case 404:
      // Shown as the API says it ("Patient not found"): the UI never guesses ownership.
      return new ApiError(404, messages[0] ?? 'Not found.')
    case 503:
      return new ApiError(503, 'Login service unavailable. Please try again shortly.')
    default:
      return new ApiError(response.status, `Something went wrong (HTTP ${response.status}).`)
  }
}
