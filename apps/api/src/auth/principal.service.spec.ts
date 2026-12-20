import type { PrismaService } from '../prisma/prisma.service.js';
import type { VerifiedIdentity } from './auth-user.js';
import { PrincipalService } from './principal.service.js';

function identity(roles: VerifiedIdentity['roles']): VerifiedIdentity {
  return { sub: 'user-sub', username: 'u', name: null, email: null, roles };
}

describe('PrincipalService', () => {
  const findUnique = vi.fn();
  const service = new PrincipalService({ patient: { findUnique } } as unknown as PrismaService);

  beforeEach(() => findUnique.mockReset());

  it('derives permissions from roles and skips the DB for staff', async () => {
    const user = await service.resolve(identity(['nurse']));
    expect(user.permissions).toEqual(['patient:read', 'record:read', 'vitals:write']);
    expect(user.patientId).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('links a patient by keycloakUserId = sub', async () => {
    findUnique.mockResolvedValue({ id: 'patient-1' });
    const user = await service.resolve(identity(['patient']));
    expect(findUnique).toHaveBeenCalledWith({ where: { keycloakUserId: 'user-sub' }, select: { id: true } });
    expect(user.patientId).toBe('patient-1');
  });

  it('leaves patientId null for a patient login with no Patient row', async () => {
    findUnique.mockResolvedValue(null);
    expect((await service.resolve(identity(['patient']))).patientId).toBeNull();
  });
});
