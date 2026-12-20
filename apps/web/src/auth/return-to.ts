/** State we pass through the login redirect so the user lands where they started. */
export interface LoginState {
  returnTo?: string
}

/**
 * Only same-origin, absolute paths ("/patients/…") are allowed back after
 * login: never "//evil.example" or "https://…" (open-redirect defense).
 */
export function safeReturnTo(state: unknown): string {
  const returnTo = (state as LoginState | undefined)?.returnTo
  if (typeof returnTo !== 'string') return '/'
  if (!returnTo.startsWith('/') || returnTo.startsWith('//') || returnTo.startsWith('/\\')) return '/'
  if (returnTo.startsWith('/callback')) return '/'
  return returnTo
}
