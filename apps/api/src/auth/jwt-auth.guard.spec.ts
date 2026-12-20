import {
  ExecutionContext,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  UnsecuredJWT,
  type CryptoKey,
  type JWTPayload,
  type JWTVerifyGetKey,
} from 'jose';
import type { AuthConfig } from './auth.constants.js';
import { JwtAuthGuard, type AuthenticatedRequest } from './jwt-auth.guard.js';
import { Public } from './access-rules.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { PrincipalService } from './principal.service.js';
import { TokenVerifier } from './token-verifier.service.js';

const CONFIG: AuthConfig = {
  issuer: 'http://localhost:8080/realms/minicare',
  audience: 'minicare-api',
  allowedClients: ['minicare-web', 'minicare-dev-cli'],
};
const KID = 'test-key';

/** No database: nobody is linked to a patient record. */
const principals = new PrincipalService({
  patient: { findUnique: () => Promise.resolve(null) },
} as unknown as PrismaService);

class ProtectedController {
  handler(): void {}
}
@Public()
class PublicController {
  handler(): void {}
}

let signingKey: CryptoKey;
let otherKey: CryptoKey;
let jwks: JWTVerifyGetKey;

beforeAll(async () => {
  Logger.overrideLogger(false);
  const pair = await generateKeyPair('RS256');
  signingKey = pair.privateKey;
  otherKey = (await generateKeyPair('RS256')).privateKey;
  const publicJwk = { ...(await exportJWK(pair.publicKey)), kid: KID, alg: 'RS256', use: 'sig' };
  jwks = createLocalJWKSet({ keys: [publicJwk] });
});

afterAll(() => Logger.overrideLogger(['log', 'error', 'warn', 'debug', 'verbose']));

/** Claims of a valid Keycloak access token from minicare-dev-cli. */
function claims(overrides: JWTPayload = {}): JWTPayload {
  const now = Math.floor(Date.now() / 1000);
  return {
    iss: CONFIG.issuer,
    aud: ['minicare-api', 'account'],
    sub: '11111111-1111-4111-8111-111111111111',
    typ: 'Bearer',
    azp: 'minicare-dev-cli',
    preferred_username: 'doctor1',
    name: 'Asha Mehta',
    email: 'doctor1@minicare.local',
    realm_access: {
      roles: ['doctor', 'offline_access', 'uma_authorization', 'default-roles-minicare'],
    },
    iat: now,
    exp: now + 300,
    ...overrides,
  };
}

function sign(payload: JWTPayload, key: CryptoKey = signingKey): Promise<string> {
  return new SignJWT(payload).setProtectedHeader({ alg: 'RS256', kid: KID, typ: 'JWT' }).sign(key);
}

function run(
  authorization?: string,
  {
    controller = ProtectedController,
    keys = jwks,
  }: { controller?: typeof ProtectedController; keys?: JWTVerifyGetKey } = {},
) {
  const request = { method: 'GET', path: '/api/me', headers: { authorization } } as unknown as AuthenticatedRequest;
  const response = { setHeader: vi.fn() };
  const context = {
    getHandler: () => Object.getOwnPropertyDescriptor(controller.prototype, 'handler')?.value,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
  } as unknown as ExecutionContext;
  const guard = new JwtAuthGuard(new Reflector(), new TokenVerifier(keys, CONFIG), principals);
  return { result: guard.canActivate(context), request, response };
}

async function expectInvalidToken(authorization: string): Promise<void> {
  const { result, response } = run(authorization);
  await expect(result).rejects.toThrow(UnauthorizedException);
  await expect(result).rejects.toThrow('Invalid or expired token');
  expect(response.setHeader).toHaveBeenCalledWith(
    'WWW-Authenticate',
    'Bearer realm="minicare", error="invalid_token"',
  );
}

describe('JwtAuthGuard', () => {
  it('allows a @Public() route without a token', async () => {
    await expect(run(undefined, { controller: PublicController }).result).resolves.toBe(true);
  });

  it('rejects a request with no Authorization header (bare challenge, RFC 6750 §3.1)', async () => {
    const { result, response } = run(undefined);
    await expect(result).rejects.toThrow(UnauthorizedException);
    expect(response.setHeader).toHaveBeenCalledWith('WWW-Authenticate', 'Bearer realm="minicare"');
  });

  it.each([
    ['Basic scheme', 'Basic dXNlcjpwYXNz'],
    ['no token', 'Bearer '],
    ['lower-case scheme + spaces', 'bearer a b'],
  ])('rejects a malformed header (%s)', async (_label, header) => {
    await expectInvalidToken(header);
  });

  it('rejects a token signed by a different key', async () => {
    await expectInvalidToken(`Bearer ${await sign(claims(), otherKey)}`);
  });

  it('rejects an expired token (beyond the 30s clock tolerance)', async () => {
    const now = Math.floor(Date.now() / 1000);
    await expectInvalidToken(`Bearer ${await sign(claims({ iat: now - 600, exp: now - 60 }))}`);
  });

  it('rejects a token from another issuer', async () => {
    await expectInvalidToken(`Bearer ${await sign(claims({ iss: 'http://localhost:8080/realms/master' }))}`);
  });

  it('rejects a token whose aud does not contain minicare-api', async () => {
    await expectInvalidToken(`Bearer ${await sign(claims({ aud: ['account'] }))}`);
  });

  it('rejects an ID token (typ "ID")', async () => {
    await expectInvalidToken(`Bearer ${await sign(claims({ typ: 'ID' }))}`);
  });

  it('rejects a token without sub', async () => {
    await expectInvalidToken(`Bearer ${await sign(claims({ sub: undefined }))}`);
  });

  it('rejects a token from a client that is not allowed (azp)', async () => {
    await expectInvalidToken(`Bearer ${await sign(claims({ azp: 'some-other-client' }))}`);
  });

  it('rejects alg "none"', async () => {
    await expectInvalidToken(`Bearer ${new UnsecuredJWT(claims()).encode()}`);
  });

  it('rejects HS256 (algorithm confusion)', async () => {
    const token = await new SignJWT(claims())
      .setProtectedHeader({ alg: 'HS256', kid: KID })
      .sign(new TextEncoder().encode('a-shared-secret-that-is-at-least-32-bytes'));
    await expectInvalidToken(`Bearer ${token}`);
  });

  it('accepts a valid token and attaches the user with persona roles and their permissions', async () => {
    const { result, request } = run(`Bearer ${await sign(claims())}`);
    await expect(result).resolves.toBe(true);
    expect(request.user).toEqual({
      sub: '11111111-1111-4111-8111-111111111111',
      username: 'doctor1',
      name: 'Asha Mehta',
      email: 'doctor1@minicare.local',
      roles: ['doctor'],
      permissions: ['patient:read', 'record:read', 'record:write'],
      patientId: null,
    });
  });

  it('returns 503 (not 401) when the signing keys cannot be fetched', async () => {
    const unreachable: JWTVerifyGetKey = () => Promise.reject(new TypeError('fetch failed'));
    const { result } = run(`Bearer ${await sign(claims())}`, { keys: unreachable });
    await expect(result).rejects.toThrow(ServiceUnavailableException);
  });
});
