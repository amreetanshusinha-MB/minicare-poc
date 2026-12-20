import type { Permission } from './permissions.js';

/**
 * Every route has exactly one effective access rule. All three decorators
 * write the same metadata key, so a handler-level rule overrides a
 * controller-level one, and two rules on the same target fail at startup.
 */
export const ACCESS_RULE = 'minicare:access-rule';

export type AccessRule =
  | { kind: 'public' }
  | { kind: 'authenticated' }
  | { kind: 'permissions'; anyOf: readonly Permission[] };

function accessRule(rule: AccessRule): ClassDecorator & MethodDecorator {
  return (target: object, key?: string | symbol, descriptor?: PropertyDescriptor) => {
    const where: object = descriptor ? (descriptor.value as object) : target;
    if (Reflect.hasOwnMetadata(ACCESS_RULE, where)) {
      const name = key ? `${(target as { constructor: { name: string } }).constructor.name}.${String(key)}` : (target as { name: string }).name;
      throw new Error(`${name} declares more than one access rule`);
    }
    Reflect.defineMetadata(ACCESS_RULE, rule, where);
  };
}

/** No token needed (e.g. health). */
export const Public = () => accessRule({ kind: 'public' });

/** Any valid access token, no specific permission (e.g. /me). */
export const AnyAuthenticated = () => accessRule({ kind: 'authenticated' });

/**
 * Caller needs AT LEAST ONE of the listed permissions ("any-of").
 * Finer checks (e.g. ownership with `:own` permissions) belong in AccessPolicy.
 */
export const RequirePermissions = (...anyOf: [Permission, ...Permission[]]) => {
  if (anyOf.length === 0) {
    throw new Error('@RequirePermissions() needs at least one permission');
  }
  return accessRule({ kind: 'permissions', anyOf });
};
