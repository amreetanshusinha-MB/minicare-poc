import { Logger, NotFoundException } from '@nestjs/common';
import { AccessPolicy, PATIENT_NOT_FOUND, PATIENT_SCOPES } from './access-policy.service.js';
import { makeUser } from './testing/users.js';

const P1 = 'a1000000-0000-4000-8000-000000000001';
const P2 = 'a1000000-0000-4000-8000-000000000002';

describe('AccessPolicy', () => {
  const policy = new AccessPolicy();
  beforeAll(() => Logger.overrideLogger(false));
  afterAll(() => Logger.overrideLogger(['log', 'error', 'warn', 'debug', 'verbose']));

  it('lets staff (patient:read) read any patient', () => {
    expect(() => policy.assertCanReadPatient(makeUser(['doctor']), P1)).not.toThrow();
    expect(() => policy.assertCanReadPatient(makeUser(['nurse']), P2)).not.toThrow();
  });

  it('lets a patient read their own record', () => {
    expect(() => policy.assertCanReadPatient(makeUser(['patient'], P1), P1)).not.toThrow();
  });

  it("gives a patient 404 (not 403) for someone else's record, with the generic message", () => {
    const attempt = () => policy.assertCanReadPatient(makeUser(['patient'], P1), P2);
    expect(attempt).toThrow(NotFoundException);
    expect(attempt).toThrow(PATIENT_NOT_FOUND);
  });

  it('gives an unlinked patient (patientId null) 404 for every id', () => {
    expect(() => policy.assertCanReadPatient(makeUser(['patient'], null), P1)).toThrow(NotFoundException);
  });

  it('denies a user with no permissions at all', () => {
    expect(() => policy.assertCanReadPatient(makeUser([]), P1)).toThrow(NotFoundException);
  });

  it('works for other patient-scoped data via scopes (records, for Step 6)', () => {
    expect(policy.canAccessPatient(makeUser(['nurse']), P2, PATIENT_SCOPES.records)).toBe(true);
    expect(policy.canAccessPatient(makeUser(['patient'], P1), P1, PATIENT_SCOPES.records)).toBe(true);
    expect(policy.canAccessPatient(makeUser(['patient'], P1), P2, PATIENT_SCOPES.records)).toBe(false);
  });
});

describe('AccessPolicy write scopes', () => {
  const policy = new AccessPolicy();
  const P1 = 'a1000000-0000-4000-8000-000000000001';

  it('are staff-only: a patient cannot write even to their own record', () => {
    expect(policy.canAccessPatient(makeUser(['patient'], P1), P1, PATIENT_SCOPES.recordWrite)).toBe(false);
    expect(policy.canAccessPatient(makeUser(['patient'], P1), P1, PATIENT_SCOPES.vitalsWrite)).toBe(false);
  });

  it('follow the permission matrix: doctors write records, nurses write vitals', () => {
    expect(policy.canAccessPatient(makeUser(['doctor']), P1, PATIENT_SCOPES.recordWrite)).toBe(true);
    expect(policy.canAccessPatient(makeUser(['nurse']), P1, PATIENT_SCOPES.recordWrite)).toBe(false);
    expect(policy.canAccessPatient(makeUser(['nurse']), P1, PATIENT_SCOPES.vitalsWrite)).toBe(true);
    expect(policy.canAccessPatient(makeUser(['doctor']), P1, PATIENT_SCOPES.vitalsWrite)).toBe(false);
  });
});
