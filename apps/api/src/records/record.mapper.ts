import type { MedicalRecord } from '../generated/prisma/client.js';
import type { MedicalRecordDto } from './dto/medical-record.dto.js';

export function toMedicalRecordDto(record: MedicalRecord): MedicalRecordDto {
  return {
    id: record.id,
    patientId: record.patientId,
    type: record.type,
    title: record.title,
    content: record.content,
    authorId: record.authorId,
    authorName: record.authorName,
    createdAt: record.createdAt.toISOString(),
  };
}
