import { useEffect, useState } from 'react'
import { useAuth } from 'react-oidc-context'
import { useMe } from '../me/use-me'
import { decodeJwtPayload } from './decode-jwt'

/**
 * DEV ONLY learning/debug tool (lazy-loaded behind import.meta.env.DEV, so it
 * is not in production builds). Shows what Keycloak put in the access token
 * next to what the API says via /me. The UI's own decisions use /me only.
 */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-2 py-1.5">
      <dt className="font-mono text-xs text-slate-400">{label}</dt>
      <dd className="font-mono text-xs break-all text-slate-100">{children}</dd>
    </div>
  )
}

export default function TokenInspector() {
  const [open, setOpen] = useState(false)
  const auth = useAuth()
  const { me } = useMe()
  const now = useNow()
  const claims = auth.user ? decodeJwtPayload(auth.user.access_token) : null

  const exp = typeof claims?.exp === 'number' ? claims.exp : undefined
  const secondsLeft = exp ? Math.max(0, Math.round(exp - now / 1000)) : undefined
  const roles = (claims?.realm_access as { roles?: string[] } | undefined)?.roles ?? []
  const show = (value: unknown) => (Array.isArray(value) ? value.join(', ') : String(value ?? '—'))

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed right-4 bottom-4 z-40 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:bg-slate-800"
      >
        {open ? 'Close' : '🔍 Token inspector'} <span className="ml-1 rounded bg-amber-400 px-1 text-[10px] text-slate-900">DEV</span>
      </button>
      {open && (
        <aside
          aria-label="Token inspector"
          className="fixed top-0 right-0 bottom-0 z-30 w-full max-w-md overflow-y-auto bg-slate-900 p-5 pb-20 text-slate-100 shadow-2xl"
        >
          <h2 className="text-base font-semibold">Token inspector</h2>
          <p className="mt-1 rounded bg-amber-400/15 p-2 text-xs text-amber-200">
            Learning / debug tool, DEV builds only. Decoded, not verified. The UI never uses these claims for
            authorization; it uses <code>/api/me</code>, and the API verifies the token on every request.
          </p>

          <h3 className="mt-5 text-xs font-semibold tracking-wide text-slate-400 uppercase">Access token claims</h3>
          {claims ? (
            <dl className="mt-1 divide-y divide-slate-800">
              <Row label="iss">{show(claims.iss)}</Row>
              <Row label="aud">{show(claims.aud)}</Row>
              <Row label="sub">{show(claims.sub)}</Row>
              <Row label="azp">{show(claims.azp)}</Row>
              <Row label="typ">{show(claims.typ)}</Row>
              <Row label="realm roles">{roles.join(', ') || '—'}</Row>
              <Row label="exp">
                {exp ? new Date(exp * 1000).toLocaleTimeString() : '—'}{' '}
                {secondsLeft !== undefined && (
                  <span className={secondsLeft < 60 ? 'text-amber-300' : 'text-emerald-300'}>
                    ({Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')} left)
                  </span>
                )}
              </Row>
            </dl>
          ) : (
            <p className="mt-2 text-xs text-slate-400">No access token.</p>
          )}

          <h3 className="mt-5 text-xs font-semibold tracking-wide text-slate-400 uppercase">
            /api/me (what the UI uses)
          </h3>
          <dl className="mt-1 divide-y divide-slate-800">
            <Row label="roles">{me?.roles.join(', ') ?? '—'}</Row>
            <Row label="permissions">{me?.permissions.join(', ') ?? '—'}</Row>
            <Row label="patientId">{me?.patientId ?? 'null'}</Row>
          </dl>

          <p className="mt-5 text-xs text-slate-400">
            Silent renew (refresh token) runs ~60 s before expiry. Watch the countdown reset.
          </p>
        </aside>
      )}
    </>
  )
}
