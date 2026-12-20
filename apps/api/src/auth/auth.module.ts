import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { createRemoteJWKSet } from 'jose';
import type { Env } from '../config/env.validation.js';
import { AUTH_CONFIG, JWKS, jwksUrlFor, type AuthConfig } from './auth.constants.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { TokenVerifier } from './token-verifier.service.js';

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
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}
