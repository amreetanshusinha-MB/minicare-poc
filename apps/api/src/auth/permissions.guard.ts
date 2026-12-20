import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ACCESS_RULE, type AccessRule } from './access-rules.js';
import type { AuthenticatedRequest } from './jwt-auth.guard.js';

/**
 * Global guard, runs after JwtAuthGuard. Enforces the route's access rule.
 * Fails closed: a route with no rule is denied (403) and logged.
 * Logs only sub, permissions and route: never tokens or patient data.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  private readonly logger = new Logger(PermissionsGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const rule = this.reflector.getAllAndOverride<AccessRule | undefined>(ACCESS_RULE, [
      context.getHandler(),
      context.getClass(),
    ]);
    const routeName = `${context.getClass().name}.${context.getHandler().name}`;

    if (!rule) {
      this.logger.warn(`${routeName}: route has no access rule, denying`);
      throw new ForbiddenException('Insufficient permissions');
    }
    if (rule.kind === 'public') return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    if (!user) {
      // Only possible if guard order is broken: refuse rather than guess.
      this.logger.error(`${routeName}: no authenticated user before PermissionsGuard`);
      throw new UnauthorizedException();
    }
    if (rule.kind === 'authenticated') return true;

    if (rule.anyOf.some((permission) => user.permissions.includes(permission))) {
      return true;
    }
    this.logger.warn(
      `denied sub=${user.sub} route="${request.method} ${request.path}" ` +
        `needs any of [${rule.anyOf.join(', ')}], has [${user.permissions.join(', ')}]`,
    );
    throw new ForbiddenException('Insufficient permissions');
  }
}
