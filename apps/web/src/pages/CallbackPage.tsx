import { Link } from 'react-router'
import { useAuth } from 'react-oidc-context'
import { ErrorMessage, Loading } from '../components/states'

/**
 * Keycloak redirects here with ?code&state. AuthProvider exchanges the code
 * (with the PKCE code_verifier) and onSigninCallback navigates away.
 */
export function CallbackPage() {
  const auth = useAuth()
  if (auth.error) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-8">
        <ErrorMessage error={auth.error} title={`Login failed: ${auth.error.message}`} />
        <Link to="/" className="btn-secondary">Back to start</Link>
      </div>
    )
  }
  return <Loading label="Signing you in…" />
}
