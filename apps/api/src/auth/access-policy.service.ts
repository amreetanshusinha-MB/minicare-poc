import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { AuthUser } from './auth-user.js';
import { hasPermission, type Permission } from './permissions.js';

/**
 * Permissions guarding patient-scoped data: `any` = every patient (staff),
 * `own` = only the caller's linked patient. A scope without `own` is staff-only.
 */
export interface PatientScope {
  any: Permission;
  own?: Permission;
}

export const PATIENT_SCOPES = {
  patient: { any: 'patient:read', own: 'patient:read:own' },
  /** Records AND vitals: vitals are part of the medical record. */
  records: { any: 'record:read', own: 'record:read:own' },
  recordWrite: { any: 'record:write' },
  vitalsWrite: { any: 'vitals:write' },
} as const satisfies Record<string, PatientScope>;

export const PATIENT_NOT_FOUND = 'Patient not found';

/** The one 404 used for "missing" AND "not yours", so existence never leaks. */
export function patientNotFound(): NotFoundException {
  return new NotFoundException(PATIENT_NOT_FOUND);
}

/**
 * Ownership checks on patient-scoped data. Runs in the service layer, after
 * PermissionsGuard has checked the caller holds at least one of the permissions.
 */
@Injectable()
export class AccessPolicy {
  private readonly logger = new Logger(AccessPolicy.name);

  /** True if the user may access data of `patientId` under `scope`. */
  canAccessPatient(user: AuthUser, patientId: string, scope: PatientScope): boolean {
    if (hasPermission(user, scope.any)) return true;
    if (!scope.own) return false;
    return hasPermission(user, scope.own) && user.patientId !== null && user.patientId === patientId;
  }

  /** Throws the same 404 as a missing patient when access is not allowed. */
  assertCanAccessPatient(user: AuthUser, patientId: string, scope: PatientScope): void {
    if (!this.canAccessPatient(user, patientId, scope)) {
      // Audit trail for possible IDOR probing; the caller just sees a 404.
      this.logger.warn(
        `ownership denied sub=${user.sub} patientId=${patientId} scope=${scope.any}|${scope.own ?? '-'}`,
      );
      throw patientNotFound();
    }
  }

  assertCanReadPatient(user: AuthUser, patientId: string): void {
    this.assertCanAccessPatient(user, patientId, PATIENT_SCOPES.patient);
  }
}
