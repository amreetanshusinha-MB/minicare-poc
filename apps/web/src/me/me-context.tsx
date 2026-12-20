import { useQuery } from '@tanstack/react-query'
import { useMemo, type ReactNode } from 'react'
import { useAuth } from 'react-oidc-context'
import { useApi } from '../api/use-api'
import type { Me } from '../api/types'
import { can as canFor } from './permissions'
import { MeContext, type MeState } from './use-me'

/** Loads GET /api/me once the user is logged in and shares it with the app. */
export function MeProvider({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const api = useApi()
  const sub = auth.user?.profile.sub

  const query = useQuery({
    queryKey: ['me', sub],
    queryFn: ({ signal }) => api<Me>('/me', { signal }),
    enabled: auth.isAuthenticated,
    staleTime: 5 * 60_000,
  })

  const value = useMemo<MeState>(
    () => ({
      me: query.data,
      isLoading: auth.isAuthenticated && query.isPending,
      error: query.error,
      can: (permission) => canFor(query.data, permission),
    }),
    [auth.isAuthenticated, query.data, query.isPending, query.error],
  )

  return <MeContext.Provider value={value}>{children}</MeContext.Provider>
}
