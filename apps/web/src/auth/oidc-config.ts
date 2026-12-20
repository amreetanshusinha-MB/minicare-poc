import type { User } from 'oidc-client-ts'
import type { AuthProviderProps } from 'react-oidc-context'
import { config } from '../config'
import { safeReturnTo } from './return-to'

/**
 * OIDC settings for the public SPA client "minicare-web".
 * oidc-client-ts always uses Authorization Code + PKCE (S256) for
 * response_type "code"; there is no client secret.
 * Tokens live in sessionStorage (library default); see docs/frontend.md.
 */
export function createOidcConfig(navigate: (to: string) => void): AuthProviderProps {
  const origin = window.location.origin
  return {
    authority: config.oidcAuthority,
    client_id: config.oidcClientId,
    redirect_uri: `${origin}/callback`,
    post_logout_redirect_uri: `${origin}/`,
    response_type: 'code',
    scope: 'openid profile email',
    automaticSilentRenew: true, // renews ~60s before expiry, using the refresh token
    onSigninCallback: (user: User | undefined) => {
      // Drop ?code=…&state=… from the URL and go back to the page the user wanted.
      window.history.replaceState({}, document.title, window.location.pathname)
      navigate(safeReturnTo(user?.state))
    },
  }
}
