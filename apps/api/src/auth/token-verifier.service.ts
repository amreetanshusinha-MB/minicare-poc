import { Inject, Injectable } from '@nestjs/common';
import { errors, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { AUTH_CONFIG, JWKS, type AuthConfig } from './auth.constants.js';
import {
  toVerifiedIdentity,
  type VerifiedIdentity,
  type KeycloakAccessToken,
} from './auth-user.js';

/** Token rejected: the caller gets a 401. `reason` is for server logs only. */
export class InvalidTokenError extends Error {
  constructor(readonly reason: string) {
    super(reason);
  }
}

/** Keys could not be fetched (Keycloak down): the caller gets a 503. */
export class KeysUnavailableError extends Error {}

/**
 * Validates a Keycloak access token. jose's jwtVerify checks the signature
 * (against the JWKS), `alg`, `iss`, `aud`, `exp`/`nbf`; we then check the
 * Keycloak-specific claims `typ`, `sub` and `azp`.
 */
@Injectable()
export class TokenVerifier {
  constructor(
    @Inject(JWKS) private readonly jwks: JWTVerifyGetKey,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  async verify(token: string): Promise<VerifiedIdentity> {
    let payload: KeycloakAccessToken;
    try {
      ({ payload } = await jwtVerify<KeycloakAccessToken>(token, this.jwks, {
        issuer: this.config.issuer,
        audience: this.config.audience,
        algorithms: ['RS256'],
        clockTolerance: 30,
        requiredClaims: ['exp', 'iat'],
      }));
    } catch (error) {
      throw this.translate(error);
    }

    if (payload.typ !== 'Bearer') {
      throw new InvalidTokenError(`typ is "${String(payload.typ)}", expected "Bearer"`);
    }
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      throw new InvalidTokenError('missing sub');
    }
    if (!payload.azp || !this.config.allowedClients.includes(payload.azp)) {
      throw new InvalidTokenError(`azp "${String(payload.azp)}" is not an allowed client`);
    }
    return toVerifiedIdentity({ ...payload, sub: payload.sub });
  }

  /** Separate "bad token" (401) from "cannot reach the key set" (503). */
  private translate(error: unknown): Error {
    const keyFetchFailed =
      error instanceof errors.JWKSTimeout ||
      !(error instanceof errors.JOSEError) || // e.g. fetch() network error
      error.code === 'ERR_JOSE_GENERIC'; // e.g. non-200 from the JWKS endpoint
    if (keyFetchFailed) {
      return new KeysUnavailableError(String(error));
    }
    return new InvalidTokenError(`${error.code}: ${error.message}`);
  }
}
