import {
  ExecutionContext,
  ForbiddenException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AnyAuthenticated, Public, RequirePermissions } from './access-rules.js';
import type { AuthUser } from './auth-user.js';
import { PermissionsGuard } from './permissions.guard.js';
import { makeUser } from './testing/users.js';

class Routes {
  @Public() publicRoute(): void {}
  @AnyAuthenticated() anyAuthRoute(): void {}
  @RequirePermissions('patient:read') staffRoute(): void {}
  @RequirePermissions('patient:read', 'patient:read:own') anyOfRoute(): void {}
  noRuleRoute(): void {}
}

@RequirePermissions('record:write')
class ClassLevelRoutes {
  inherited(): void {}
  @AnyAuthenticated() overridden(): void {}
}

type Target = { new (): object; prototype: object };

function check(target: Target, method: string, user?: AuthUser): boolean {
  const handler = Object.getOwnPropertyDescriptor(target.prototype, method)?.value as () => void;
  const context = {
    getHandler: () => handler,
    getClass: () => target,
    switchToHttp: () => ({ getRequest: () => ({ user, method: 'GET', path: `/${method}` }) }),
  } as unknown as ExecutionContext;
  return new PermissionsGuard(new Reflector()).canActivate(context);
}

const doctor = makeUser(['doctor']);
const nurse = makeUser(['nurse']);
const patient = makeUser(['patient'], 'patient-1');

describe('PermissionsGuard', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('allows @Public() routes without a user', () => {
    expect(check(Routes, 'publicRoute')).toBe(true);
  });

  it('allows @AnyAuthenticated() routes for any persona', () => {
    for (const user of [doctor, nurse, patient]) {
      expect(check(Routes, 'anyAuthRoute', user)).toBe(true);
    }
  });

  it('allows @RequirePermissions() when the user has the permission', () => {
    expect(check(Routes, 'staffRoute', doctor)).toBe(true);
    expect(check(Routes, 'staffRoute', nurse)).toBe(true);
  });

  it('uses any-of semantics: one matching permission is enough', () => {
    expect(check(Routes, 'anyOfRoute', doctor)).toBe(true); // has patient:read
    expect(check(Routes, 'anyOfRoute', patient)).toBe(true); // has patient:read:own
  });

  it('denies with 403 when no permission matches, and logs sub + route', () => {
    expect(() => check(Routes, 'staffRoute', patient)).toThrow(ForbiddenException);
    expect(() => check(Routes, 'staffRoute', patient)).toThrow('Insufficient permissions');
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/sub=sub-patient .*needs any of \[patient:read\]/);
  });

  it('denies a user with no persona roles', () => {
    expect(() => check(Routes, 'anyOfRoute', makeUser([]))).toThrow(ForbiddenException);
  });

  it('fails closed with 403 on a route that has no access rule, naming the handler', () => {
    expect(() => check(Routes, 'noRuleRoute', doctor)).toThrow(ForbiddenException);
    expect(String(warn.mock.calls[0]?.[0])).toContain('Routes.noRuleRoute: route has no access rule');
  });

  it('refuses (401) if it runs without an authenticated user on a protected route', () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    expect(() => check(Routes, 'anyAuthRoute', undefined)).toThrow(UnauthorizedException);
  });

  it('applies a controller-level rule, and lets a handler-level rule override it', () => {
    expect(check(ClassLevelRoutes, 'inherited', doctor)).toBe(true);
    expect(() => check(ClassLevelRoutes, 'inherited', nurse)).toThrow(ForbiddenException);
    expect(check(ClassLevelRoutes, 'overridden', nurse)).toBe(true);
  });
});

describe('access rule decorators', () => {
  it('refuse two rules on the same handler (fails at class definition)', () => {
    expect(() => {
      class Broken {
        @Public()
        @RequirePermissions('patient:read')
        route(): void {}
      }
      return Broken;
    }).toThrow('Broken.route declares more than one access rule');
  });
});
