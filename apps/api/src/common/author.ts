import type { AuthUser } from '../auth/auth-user.js';

/**
 * Who wrote an entry, derived ONLY from the verified token, never from the
 * request body. Falls back to the username if the token has no `name`.
 */
export function authorOf(user: AuthUser): { id: string; name: string } {
  return { id: user.sub, name: user.name ?? user.username };
}
