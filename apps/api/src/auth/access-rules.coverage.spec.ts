/**
 * "Secure by default" guard rail: every HTTP route registered in the app must
 * declare an access rule (@Public, @AnyAuthenticated or @RequirePermissions).
 * Adding a controller method without one makes this test fail.
 */
import { Controller, Get, Module, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryModule, DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ACCESS_RULE, AnyAuthenticated, type AccessRule } from './access-rules.js';

interface RouteInfo {
  route: string;
  rule: AccessRule | undefined;
}

/** All controller routes in the module graph, with their effective access rule. */
async function collectRoutes(rootModule: Type): Promise<RouteInfo[]> {
  const moduleRef = await Test.createTestingModule({
    imports: [rootModule, DiscoveryModule],
  }).compile();
  const discovery = moduleRef.get(DiscoveryService);
  const reflector = moduleRef.get(Reflector);
  const scanner = new MetadataScanner();

  const routes: RouteInfo[] = [];
  for (const wrapper of discovery.getControllers()) {
    const controller = wrapper.metatype as Type | null;
    if (!controller) continue;
    const prototype = controller.prototype as Record<string, unknown>;
    for (const methodName of scanner.getAllMethodNames(prototype)) {
      const handler = prototype[methodName] as () => unknown;
      if (Reflect.getMetadata(METHOD_METADATA, handler) === undefined) continue; // not a route
      routes.push({
        route: `${controller.name}.${methodName} (${String(Reflect.getMetadata(PATH_METADATA, handler))})`,
        rule: reflector.getAllAndOverride<AccessRule | undefined>(ACCESS_RULE, [handler, controller]),
      });
    }
  }
  await moduleRef.close();
  return routes;
}

describe('access rule coverage', () => {
  it('every route in AppModule declares an access rule', async () => {
    // Placeholder config so AppModule can be built without a .env (no DB/Keycloak is contacted).
    process.env['DATABASE_URL'] ??= 'postgresql://u:p@localhost:5432/minicare';
    process.env['CORS_ORIGIN'] ??= 'http://localhost:5173';
    process.env['KEYCLOAK_ISSUER'] ??= 'http://localhost:8080/realms/minicare';
    process.env['KEYCLOAK_AUDIENCE'] ??= 'minicare-api';
    process.env['KEYCLOAK_ALLOWED_CLIENTS'] ??= 'minicare-web,minicare-dev-cli';
    const { AppModule } = await import('../app.module.js');

    const routes = await collectRoutes(AppModule);
    expect(routes.length).toBeGreaterThanOrEqual(5); // sanity: discovery really found the controllers
    expect(routes.filter((r) => !r.rule).map((r) => r.route)).toEqual([]);
  });

  it('detects a route without an access rule (self-test)', async () => {
    @Controller('leaky')
    class LeakyController {
      @Get() @AnyAuthenticated() fine(): void {}
      @Get('oops') forgotten(): void {}
    }
    @Module({ controllers: [LeakyController] })
    class LeakyModule {}

    const missing = (await collectRoutes(LeakyModule)).filter((r) => !r.rule).map((r) => r.route);
    expect(missing).toEqual(['LeakyController.forgotten (oops)']);
  });
});
