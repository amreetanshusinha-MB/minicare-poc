import { lazy, Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useAuth } from 'react-oidc-context'
import type { LoginState } from '../auth/return-to'
import { useMe } from '../me/use-me'
import { Header } from './Header'
import { ErrorMessage, Loading } from './states'

// DEV-only learning tool. In production builds this branch is removed entirely.
const TokenInspector = import.meta.env.DEV ? lazy(() => import('../dev/TokenInspector')) : null

/** Layout for every logged-in page: ensures a session and a loaded /me. */
export function AppLayout() {
  const auth = useAuth()
  const location = useLocation()
  const { me, isLoading, error } = useMe()
  const needsLogin = !auth.isLoading && !auth.isAuthenticated && !auth.activeNavigator && !auth.error

  useEffect(() => {
    if (needsLogin) {
      const state: LoginState = { returnTo: location.pathname + location.search }
      void auth.signinRedirect({ state })
    }
  }, [needsLogin, auth, location.pathname, location.search])

  if (auth.error) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <ErrorMessage error={auth.error} title={`Login failed: ${auth.error.message}`} />
      </div>
    )
  }
  if (auth.isLoading || !auth.isAuthenticated) return <Loading label="Redirecting to login…" />
  if (isLoading) return <Loading label="Loading your profile…" />
  if (error || !me) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <ErrorMessage error={error} title="Could not load your profile" />
      </div>
    )
  }

  return (
    <div className="min-h-dvh">
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
      {TokenInspector && (
        <Suspense fallback={null}>
          <TokenInspector />
        </Suspense>
      )}
    </div>
  )
}
