import { createContext, useContext } from 'react'
import type { Me, Permission } from '../api/types'

export interface MeState {
  me: Me | undefined
  isLoading: boolean
  error: Error | null
  /** UI permission check, from GET /api/me (never from a decoded token). */
  can: (permission: Permission) => boolean
}

export const MeContext = createContext<MeState | undefined>(undefined)

export function useMe(): MeState {
  const state = useContext(MeContext)
  if (!state) throw new Error('useMe() must be used inside <MeProvider>')
  return state
}
