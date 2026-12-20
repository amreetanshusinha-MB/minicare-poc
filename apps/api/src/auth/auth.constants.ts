/** DI token for the JWKS key resolver (remote in the app, local in tests). */
export const JWKS = Symbol('JWKS');

/** DI token for the token validation settings. */
export const AUTH_CONFIG = Symbol('AUTH_CONFIG');

export interface AuthConfig {
  /** Exact expected `iss`. */
  issuer: string;
  /** Must be contained in `aud`. */
  audience: string;
  /** Allowed `azp` values (client ids). */
  allowedClients: string[];
}

/** Keycloak's well-known JWKS path under the realm issuer. */
export function jwksUrlFor(issuer: string): URL {
  return new URL(`${issuer.replace(/\/$/, '')}/protocol/openid-connect/certs`);
}
