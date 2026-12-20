import type { AuthUser, Persona } from '../auth-user.js';
import { permissionsFor } from '../permissions.js';

/** Build an AuthUser for unit tests (permissions derived from roles, like production). */
export function makeUser(roles: Persona[], patientId: string | null = null): AuthUser {
  return {
    sub: `sub-${roles.join('-') || 'none'}`,
    username: roles[0] ?? 'nobody',
    name: null,
    email: null,
    roles,
    permissions: permissionsFor(roles),
    patientId,
  };
}
