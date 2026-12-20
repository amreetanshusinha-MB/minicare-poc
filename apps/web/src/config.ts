/** Build-time config from VITE_* env vars. Fails fast with a clear message. */
function required(name: 'VITE_OIDC_AUTHORITY' | 'VITE_OIDC_CLIENT_ID' | 'VITE_API_BASE_URL'): string {
  const value = import.meta.env[name] as string | undefined
  if (!value) {
    throw new Error(`Missing ${name}. Copy apps/web/.env.example to apps/web/.env.`)
  }
  return value.replace(/\/$/, '')
}

export const config = {
  oidcAuthority: required('VITE_OIDC_AUTHORITY'),
  oidcClientId: required('VITE_OIDC_CLIENT_ID'),
  apiBaseUrl: required('VITE_API_BASE_URL'),
} as const
