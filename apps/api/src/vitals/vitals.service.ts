import { Injectable, Logger } from '@nestjs/common';
import { PATIENT_SCOPES } from '../auth/access-policy.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { authorOf } from '../common/author.js';
import type { LimitQueryDto } from '../common/limit-query.dto.js';
import { PatientsService } from '../patients/patients.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateVitalsDto } from './dto/create-vitals.dto.js';
import type { VitalSignDto } from './dto/vital-sign.dto.js';
import { toVitalSignDto } from './vital-sign.mapper.js';

/**
 * Vitals are part of the medical record: reading them uses the records scope
 * (record:read / record:read:own); writing needs vitals:write. Append-only.
 */
@Injectable()
export class VitalsService {
  private readonly logger = new Logger(VitalsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly patients: PatientsService,
  ) {}

  async list(user: AuthUser, patientId: string, query: LimitQueryDto): Promise<VitalSignDto[]> {
    await this.patients.assertAccessible(user, patientId, PATIENT_SCOPES.records);
    const vitals = await this.prisma.vitalSign.findMany({
      where: { patientId },
      orderBy: { recordedAt: 'desc' },
      take: query.limit,
    });
    return vitals.map(toVitalSignDto);
  }

  async create(user: AuthUser, patientId: string, dto: CreateVitalsDto): Promise<VitalSignDto> {
    await this.patients.assertAccessible(user, patientId, PATIENT_SCOPES.vitalsWrite);
    const recorder = authorOf(user);
    const vital = await this.prisma.vitalSign.create({
      data: {
        patientId,
        // Explicit field list: nothing else from the request reaches the DB.
        systolic: dto.systolic,
        diastolic: dto.diastolic,
        pulse: dto.pulse,
        temperatureC: dto.temperatureC,
        spo2: dto.spo2 ?? null,
        recordedAt: dto.recordedAt ? new Date(dto.recordedAt) : new Date(),
        recordedById: recorder.id,
        recordedByName: recorder.name,
      },
    });
    // Audit: ids only, never measured values or names.
    this.logger.log(`vitals.create sub=${user.sub} patientId=${patientId} vitalsId=${vital.id}`);
    return toVitalSignDto(vital);
  }
}
