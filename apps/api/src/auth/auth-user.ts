import type { JWTPayload } from 'jose';

export const PERSONAS = ['doctor', 'nurse', 'patient'] as const;
export type Persona = (typeof PERSONAS)[number];

/** The authenticated caller, attached to `request.user` by JwtAuthGuard. */
export interface AuthUser {
  /** Keycloak user id (token `sub`). */
  sub: string;
  username: string;
  name: string | null;
  email: string | null;
  /** Only MiniCare personas; Keycloak's built-in roles are dropped. */
  roles: Persona[];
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

/** Map a verified token payload to AuthUser (payload must already have a `sub`). */
export function toAuthUser(
  payload: KeycloakAccessToken & { sub: string },
): AuthUser {
  const realmRoles = payload.realm_access?.roles;
  return {
    sub: payload.sub,
    username: payload.preferred_username ?? payload.sub,
    name: payload.name ?? null,
    email: payload.email ?? null,
    roles: Array.isArray(realmRoles) ? realmRoles.filter(isPersona) : [],
  };
}
