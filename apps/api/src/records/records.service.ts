import { Injectable, Logger } from '@nestjs/common';
import { PATIENT_SCOPES } from '../auth/access-policy.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { authorOf } from '../common/author.js';
import { PatientsService } from '../patients/patients.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateRecordDto } from './dto/create-record.dto.js';
import type { ListRecordsQueryDto } from './dto/list-records-query.dto.js';
import type { MedicalRecordDto } from './dto/medical-record.dto.js';
import { toMedicalRecordDto } from './record.mapper.js';

/** Medical records are append-only: create and list, never update or delete. */
@Injectable()
export class RecordsService {
  private readonly logger = new Logger(RecordsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly patients: PatientsService,
  ) {}

  async list(user: AuthUser, patientId: string, query: ListRecordsQueryDto): Promise<MedicalRecordDto[]> {
    await this.patients.assertAccessible(user, patientId, PATIENT_SCOPES.records);
    const records = await this.prisma.medicalRecord.findMany({
      where: { patientId, ...(query.type ? { type: query.type } : {}) },
      orderBy: { createdAt: 'desc' },
      take: query.limit,
    });
    return records.map(toMedicalRecordDto);
  }

  async create(user: AuthUser, patientId: string, dto: CreateRecordDto): Promise<MedicalRecordDto> {
    await this.patients.assertAccessible(user, patientId, PATIENT_SCOPES.recordWrite);
    const author = authorOf(user);
    const record = await this.prisma.medicalRecord.create({
      data: {
        patientId,
        // Explicit field list: nothing else from the request reaches the DB.
        type: dto.type,
        title: dto.title,
        content: dto.content,
        authorId: author.id,
        authorName: author.name,
      },
    });
    // Audit: ids only, never clinical content or names.
    this.logger.log(`record.create sub=${user.sub} patientId=${patientId} recordId=${record.id}`);
    return toMedicalRecordDto(record);
  }
}
