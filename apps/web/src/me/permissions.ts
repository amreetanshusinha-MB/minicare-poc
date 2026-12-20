import type { Me, Permission, Persona } from '../api/types'

/**
 * Permission helpers. UI decisions use ONLY `me.permissions` from GET /api/me,
 * never a decoded token. This is UX: the API enforces the same rules again.
 */
export function can(me: Me | undefined, permission: Permission): boolean {
  return me?.permissions.includes(permission) ?? false
}

export function canAny(me: Me | undefined, permissions: readonly Permission[]): boolean {
  return permissions.some((permission) => can(me, permission))
}

/** Where "/" sends a logged-in user. */
export function homePathFor(me: Me | undefined): string {
  if (can(me, 'patient:read')) return '/patients'
  if (can(me, 'patient:read:own')) return '/my-health'
  return '/not-allowed'
}

/** The persona shown in the header badge (first match in this order). */
export function primaryPersona(me: Me | undefined): Persona | undefined {
  return (['doctor', 'nurse', 'patient'] as const).find((p) => me?.roles.includes(p))
}

/** Display name, with "Dr." for doctors. Names in the system carry no titles. */
export function displayName(me: Me | undefined): string {
  if (!me) return ''
  const name = me.name ?? me.username
  return me.roles.includes('doctor') ? `Dr. ${name}` : name
}
