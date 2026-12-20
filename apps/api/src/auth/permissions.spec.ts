import { PERMISSIONS, permissionsFor, ROLE_PERMISSIONS } from './permissions.js';

describe('ROLE_PERMISSIONS', () => {
  it('matches the agreed permission matrix exactly', () => {
    expect(ROLE_PERMISSIONS).toEqual({
      doctor: ['patient:read', 'record:read', 'record:write'],
      nurse: ['patient:read', 'record:read', 'vitals:write'],
      patient: ['patient:read:own', 'record:read:own'],
    });
  });

  it('only uses known permissions', () => {
    for (const perms of Object.values(ROLE_PERMISSIONS)) {
      for (const perm of perms) expect(PERMISSIONS).toContain(perm);
    }
  });

  it('never gives a patient a staff-wide permission', () => {
    expect(ROLE_PERMISSIONS.patient.every((p) => p.endsWith(':own'))).toBe(true);
  });
});

describe('permissionsFor', () => {
  it('returns nothing for no roles', () => {
    expect(permissionsFor([])).toEqual([]);
  });

  it('unions multiple roles without duplicates', () => {
    expect(permissionsFor(['doctor', 'nurse']).sort()).toEqual(
      ['patient:read', 'record:read', 'record:write', 'vitals:write'].sort(),
    );
  });
});
