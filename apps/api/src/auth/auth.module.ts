import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { createRemoteJWKSet } from 'jose';
import type { Env } from '../config/env.validation.js';
import { AccessPolicy } from './access-policy.service.js';
import { AUTH_CONFIG, JWKS, jwksUrlFor, type AuthConfig } from './auth.constants.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { PermissionsGuard } from './permissions.guard.js';
import { PrincipalService } from './principal.service.js';
import { TokenVerifier } from './token-verifier.service.js';

@Global()
@Module({
  providers: [
    {
      provide: AUTH_CONFIG,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): AuthConfig => ({
        issuer: config.get('KEYCLOAK_ISSUER', { infer: true }),
        audience: config.get('KEYCLOAK_AUDIENCE', { infer: true }),
        allowedClients: config.get('KEYCLOAK_ALLOWED_CLIENTS', { infer: true }),
      }),
    },
    {
      // Created once. jose fetches the keys lazily on first use, caches them,
      // and refetches when a token has an unknown `kid` (key rotation).
      provide: JWKS,
      inject: [AUTH_CONFIG],
      useFactory: (auth: AuthConfig) => createRemoteJWKSet(jwksUrlFor(auth.issuer)),
    },
    TokenVerifier,
    PrincipalService,
    AccessPolicy,
    // ORDER MATTERS. Nest applies APP_GUARD providers in the order it scans
    // them, which within one module is this array's order. Keep both guards
    // here, JwtAuthGuard first: 401 (who are you?) before 403 (are you allowed?).
    // PermissionsGuard also fails closed if it ever runs without a user.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
  exports: [AccessPolicy],
})
export class AuthModule {}
