import type { Persona } from './auth-user.js';

/** Single source of truth for what each persona may do. */
export const PERMISSIONS = [
  'patient:read',
  'patient:read:own',
  'record:read',
  'record:read:own',
  'record:write',
  'vitals:write',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Readonly<Record<Persona, readonly Permission[]>> = {
  doctor: ['patient:read', 'record:read', 'record:write'],
  nurse: ['patient:read', 'record:read', 'vitals:write'],
  patient: ['patient:read:own', 'record:read:own'],
};

/** Union of the permissions of every persona the user has (no duplicates). */
export function permissionsFor(roles: readonly Persona[]): Permission[] {
  return [...new Set(roles.flatMap((role) => ROLE_PERMISSIONS[role]))];
}

export function hasPermission(
  user: { permissions: readonly Permission[] },
  permission: Permission,
): boolean {
  return user.permissions.includes(permission);
}
