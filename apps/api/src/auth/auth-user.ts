import type { JWTPayload } from 'jose';
import type { Permission } from './permissions.js';

export const PERSONAS = ['doctor', 'nurse', 'patient'] as const;
export type Persona = (typeof PERSONAS)[number];

/** Who the token says the caller is (after signature + claim checks). */
export interface VerifiedIdentity {
  /** Keycloak user id (token `sub`). */
  sub: string;
  username: string;
  name: string | null;
  email: string | null;
  /** Only MiniCare personas; Keycloak's built-in roles are dropped. */
  roles: Persona[];
}

/** The caller as seen by controllers: `request.user`, via @CurrentUser(). */
export interface AuthUser extends VerifiedIdentity {
  /** Union of the permissions of the user's personas. */
  permissions: Permission[];
  /** Patient linked by Patient.keycloakUserId = sub (patients only), else null. */
  patientId: string | null;
}

/** Keycloak-specific claims we read from a verified access token. */
export interface KeycloakAccessToken extends JWTPayload {
  typ?: string;
  azp?: string;
  preferred_username?: string;
  name?: string;
  email?: string;
  realm_access?: { roles?: unknown };
}

function isPersona(role: unknown): role is Persona {
  return (PERSONAS as readonly unknown[]).includes(role);
}

/** Map a verified token payload (which must have a `sub`) to an identity. */
export function toVerifiedIdentity(
  payload: KeycloakAccessToken & { sub: string },
): VerifiedIdentity {
  const realmRoles = payload.realm_access?.roles;
  return {
    sub: payload.sub,
    username: payload.preferred_username ?? payload.sub,
    name: payload.name ?? null,
    email: payload.email ?? null,
    roles: Array.isArray(realmRoles) ? realmRoles.filter(isPersona) : [],
  };
}
