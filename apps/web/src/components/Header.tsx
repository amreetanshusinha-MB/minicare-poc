import { useQueryClient } from '@tanstack/react-query'
import { NavLink } from 'react-router'
import { useAuth } from 'react-oidc-context'
import { useMe } from '../me/use-me'
import { displayName, primaryPersona } from '../me/permissions'
import { Logo } from './Logo'
import { RoleBadge } from './RoleBadge'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-teal-50 text-teal-800' : 'text-slate-600 hover:text-slate-900'}`

export function Header() {
  const auth = useAuth()
  const queryClient = useQueryClient()
  const { me, can } = useMe()
  const persona = primaryPersona(me)

  const logout = async () => {
    queryClient.clear()
    // Ends the Keycloak SSO session too, then comes back to "/".
    await auth.signoutRedirect()
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
        <Logo />
        <nav className="flex gap-1">
          {can('patient:read') && <NavLink to="/patients" className={navClass}>Patients</NavLink>}
          {can('patient:read:own') && <NavLink to="/my-health" className={navClass}>My health</NavLink>}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {me && (
            <>
              <span className="text-sm font-medium text-slate-800">{displayName(me)}</span>
              {persona && <RoleBadge persona={persona} />}
            </>
          )}
          <button type="button" className="btn-secondary py-1.5" onClick={() => void logout()}>
            Log out
          </button>
        </div>
      </div>
    </header>
  )
}
