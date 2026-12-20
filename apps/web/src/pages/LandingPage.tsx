import { lazy, Suspense } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from 'react-oidc-context'
import type { LoginState } from '../auth/return-to'
import { Logo } from '../components/Logo'
import { ErrorMessage, Loading } from '../components/states'
import { useMe } from '../me/use-me'
import { homePathFor } from '../me/permissions'

// DEV-only: demo credentials must never ship in a production bundle.
const DemoPersonas = import.meta.env.DEV ? lazy(() => import('../dev/DemoPersonas')) : null

export function LandingPage() {
  const auth = useAuth()
  const { me, isLoading, error } = useMe()

  if (auth.isLoading || auth.activeNavigator) return <Loading label="Checking your session…" />
  if (auth.isAuthenticated) {
    if (isLoading) return <Loading label="Loading your profile…" />
    if (me) return <Navigate to={homePathFor(me)} replace />
  }

  const login = () => {
    const state: LoginState = { returnTo: '/' }
    void auth.signinRedirect({ state })
  }

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-14 max-w-5xl items-center px-4">
        <Logo />
      </header>
      <main className="mx-auto max-w-5xl px-4 py-16">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-wide text-teal-700 uppercase">OAuth 2.0 · OpenID Connect · PKCE</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">MiniCare</h1>
          <p className="mt-4 text-lg text-slate-600">
            A small clinic portal where doctors, nurses and patients each see exactly what their role allows,
            with login by Keycloak and every request checked by the API.
          </p>
          {(auth.error ?? error) && (
            <div className="mt-6">
              <ErrorMessage error={auth.error ?? error} title="Something went wrong while signing in" />
            </div>
          )}
          <button type="button" className="btn-primary mt-8 px-6 py-2.5 text-base" onClick={login}>
            Log in
          </button>
        </div>
        {DemoPersonas && (
          <Suspense fallback={null}>
            <DemoPersonas />
          </Suspense>
        )}
      </main>
    </div>
  )
}
