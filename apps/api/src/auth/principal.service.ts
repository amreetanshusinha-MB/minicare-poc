import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser, VerifiedIdentity } from './auth-user.js';
import { permissionsFor } from './permissions.js';

/** Turns a verified token identity into the AuthUser (once per request). */
@Injectable()
export class PrincipalService {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(identity: VerifiedIdentity): Promise<AuthUser> {
    return {
      ...identity,
      permissions: permissionsFor(identity.roles),
      patientId: await this.findLinkedPatientId(identity),
    };
  }

  /** Patients are linked via Patient.keycloakUserId = sub. Staff: no lookup. */
  private async findLinkedPatientId(identity: VerifiedIdentity): Promise<string | null> {
    if (!identity.roles.includes('patient')) return null;
    const patient = await this.prisma.patient.findUnique({
      where: { keycloakUserId: identity.sub },
      select: { id: true },
    });
    return patient?.id ?? null;
  }
}
