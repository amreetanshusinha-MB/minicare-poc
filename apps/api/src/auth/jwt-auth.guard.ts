import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { ACCESS_RULE, type AccessRule } from './access-rules.js';
import type { AuthUser, VerifiedIdentity } from './auth-user.js';
import { PrincipalService } from './principal.service.js';
import {
  InvalidTokenError,
  KeysUnavailableError,
  TokenVerifier,
} from './token-verifier.service.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const BEARER = /^Bearer ([A-Za-z0-9\-._~+/]+=*)$/;
const REALM = 'realm="minicare"';

/**
 * Global guard: every route needs a valid access token unless @Public().
 * Errors follow RFC 6750: a missing token gets a bare challenge, a bad token
 * gets error="invalid_token". The token itself is never logged.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly verifier: TokenVerifier,
    private readonly principals: PrincipalService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.getAllAndOverride<AccessRule | undefined>(ACCESS_RULE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (rule?.kind === 'public') return true;

    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const response = http.getResponse<Response>();
    const route = `${request.method} ${request.path}`;

    const header = request.headers.authorization;
    if (!header) {
      this.logger.debug(`${route}: no Authorization header`);
      response.setHeader('WWW-Authenticate', `Bearer ${REALM}`);
      throw new UnauthorizedException('Missing bearer token');
    }

    const match = BEARER.exec(header);
    if (!match) {
      return this.reject(response, route, 'Authorization header is not "Bearer <token>"');
    }

    let identity: VerifiedIdentity;
    try {
      identity = await this.verifier.verify(match[1]);
    } catch (error) {
      if (error instanceof InvalidTokenError) {
        return this.reject(response, route, error.reason);
      }
      if (error instanceof KeysUnavailableError) {
        this.logger.error(`${route}: cannot load signing keys: ${error.message}`);
        throw new ServiceUnavailableException('Authorization server unavailable');
      }
      throw error;
    }

    // Permissions + linked patientId, resolved once per request.
    request.user = await this.principals.resolve(identity);
    return true;
  }

  private reject(response: Response, route: string, reason: string): never {
    this.logger.warn(`${route}: rejected token: ${reason}`);
    response.setHeader('WWW-Authenticate', `Bearer ${REALM}, error="invalid_token"`);
    throw new UnauthorizedException('Invalid or expired token');
  }
}
