import { Injectable } from '@nestjs/common';
import {
  AccessPolicy,
  patientNotFound,
  type PatientScope,
} from '../auth/access-policy.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PatientListItemDto } from './dto/patient-list-item.dto.js';
import type { PatientProfileDto } from './dto/patient-profile.dto.js';
import { toPatientListItem, toPatientProfile } from './patient.mapper.js';

@Injectable()
export class PatientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: AccessPolicy,
  ) {}

  /** Staff list. Each search word must match the first or last name. */
  async list(search?: string): Promise<PatientListItemDto[]> {
    const words = search ? search.split(/\s+/).filter(Boolean) : [];
    const patients = await this.prisma.patient.findMany({
      where: {
        AND: words.map((word) => ({
          OR: [
            { firstName: { contains: word, mode: 'insensitive' as const } },
            { lastName: { contains: word, mode: 'insensitive' as const } },
          ],
        })),
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });
    return patients.map(toPatientListItem);
  }

  /** Ownership is checked BEFORE the lookup, and both failures give the same 404. */
  async getById(user: AuthUser, patientId: string): Promise<PatientProfileDto> {
    this.policy.assertCanReadPatient(user, patientId);
    const patient = await this.prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) throw patientNotFound();
    return toPatientProfile(patient);
  }

  /**
   * For patient-scoped sub-resources (records, vitals): ownership check first,
   * then existence. Both failures give the same 404.
   */
  async assertAccessible(user: AuthUser, patientId: string, scope: PatientScope): Promise<void> {
    this.policy.assertCanAccessPatient(user, patientId, scope);
    const exists = await this.prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } });
    if (!exists) throw patientNotFound();
  }

  /** The caller's own profile; 404 if their login is not linked to a patient. */
  async getOwn(user: AuthUser): Promise<PatientProfileDto> {
    if (!user.patientId) throw patientNotFound();
    return this.getById(user, user.patientId);
  }
}
