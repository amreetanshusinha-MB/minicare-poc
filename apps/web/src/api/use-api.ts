import { useMemo } from 'react'
import { useAuth } from 'react-oidc-context'
import { config } from '../config'
import { createApiClient, type ApiClient } from './client'

/** The API client bound to the current OIDC session (rebuilt when the user/token changes). */
export function useApi(): ApiClient {
  const { user, signinSilent, signinRedirect } = useAuth()
  const accessToken = user?.access_token

  return useMemo(
    () =>
      createApiClient({
        baseUrl: config.apiBaseUrl,
        getAccessToken: () => accessToken,
        renewToken: async () => (await signinSilent())?.access_token,
        redirectToLogin: () =>
          signinRedirect({ state: { returnTo: window.location.pathname + window.location.search } }),
      }),
    [accessToken, signinSilent, signinRedirect],
  )
}
