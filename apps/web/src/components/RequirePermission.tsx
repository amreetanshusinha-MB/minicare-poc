import type { ReactNode } from 'react'
import type { Permission } from '../api/types'
import { useMe } from '../me/use-me'
import { canAny } from '../me/permissions'
import { NotAllowedPage } from '../pages/NotAllowedPage'

/**
 * Shows the page only if the user has at least one of `anyOf`.
 * UX only: the API enforces the same permissions on every request.
 */
export function RequirePermission({ anyOf, children }: { anyOf: Permission[]; children: ReactNode }) {
  const { me } = useMe()
  return canAny(me, anyOf) ? children : <NotAllowedPage />
}
