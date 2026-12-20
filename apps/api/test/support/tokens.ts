import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type CryptoKey, type JWTVerifyGetKey } from 'jose';

/** The seeded Keycloak users (same subs as the realm export). */
export const PERSONAS = {
  doctor1: { sub: '11111111-1111-4111-8111-111111111111', name: 'Asha Mehta', role: 'doctor' },
  nurse1: { sub: '22222222-2222-4222-8222-222222222222', name: 'Ravi Kulkarni', role: 'nurse' },
  patient1: { sub: '33333333-3333-4333-8333-333333333331', name: 'Neha Sharma', role: 'patient' },
  patient2: { sub: '33333333-3333-4333-8333-333333333332', name: 'Arjun Verma', role: 'patient' },
} as const;

export type PersonaName = keyof typeof PERSONAS;

/**
 * A local stand-in for Keycloak: a key pair, its JWKS (to override the app's
 * JWKS provider) and a signer producing Keycloak-shaped access tokens.
 */
export async function createTestIssuer(issuer: string): Promise<{
  jwks: JWTVerifyGetKey;
  tokenFor: (persona: PersonaName) => Promise<string>;
}> {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: 'e2e', alg: 'RS256', use: 'sig' }] });

  const sign = (key: CryptoKey, persona: PersonaName) => {
    const p = PERSONAS[persona];
    return new SignJWT({
      typ: 'Bearer',
      azp: 'minicare-dev-cli',
      preferred_username: persona,
      name: p.name,
      realm_access: { roles: [p.role, 'offline_access', 'default-roles-minicare'] },
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'e2e', typ: 'JWT' })
      .setIssuer(issuer)
      .setAudience(['minicare-api', 'account'])
      .setSubject(p.sub)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(key);
  };

  return { jwks, tokenFor: (persona) => sign(privateKey, persona) };
}
