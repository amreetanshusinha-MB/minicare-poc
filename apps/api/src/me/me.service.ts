import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { MeResponseDto } from './dto/me-response.dto.js';

@Injectable()
export class MeService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(user: AuthUser): Promise<MeResponseDto> {
    return { ...user, patientId: await this.findLinkedPatientId(user) };
  }

  /** Patients are linked to Keycloak users via Patient.keycloakUserId = sub. */
  private async findLinkedPatientId(user: AuthUser): Promise<string | null> {
    if (!user.roles.includes('patient')) return null;
    const patient = await this.prisma.patient.findUnique({
      where: { keycloakUserId: user.sub },
      select: { id: true },
    });
    return patient?.id ?? null;
  }
}
