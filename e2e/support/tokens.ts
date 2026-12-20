import { ISSUER, PASSWORD, type Persona } from './env.ts'

/**
 * DEV ONLY: an access token via the minicare-dev-cli client (password grant).
 * Used by the API matrix and for test-data setup. Browser tests always log in
 * through the real Keycloak login page instead.
 */
export async function getToken(username: Persona): Promise<string> {
  const response = await fetch(`${ISSUER}/protocol/openid-connect/token`, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'password', client_id: 'minicare-dev-cli', username, password: PASSWORD }),
  })
  const body = (await response.json()) as { access_token?: string; error_description?: string }
  if (!response.ok || !body.access_token) {
    throw new Error(`Token for ${username} failed (${response.status}): ${body.error_description ?? 'no access_token'}`)
  }
  return body.access_token
}

/** Same header and signature, edited payload: what an attacker would try. */
export function tamperPayload(token: string, edit: (payload: Record<string, unknown>) => void): string {
  const [header, payload, signature] = token.split('.')
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Record<string, unknown>
  edit(claims)
  return [header, Buffer.from(JSON.stringify(claims)).toString('base64url'), signature].join('.')
}
