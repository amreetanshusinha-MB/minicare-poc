import type { VitalSign } from '../generated/prisma/client.js';
import type { VitalSignDto } from './dto/vital-sign.dto.js';

export function toVitalSignDto(vital: VitalSign): VitalSignDto {
  return {
    id: vital.id,
    patientId: vital.patientId,
    systolic: vital.systolic,
    diastolic: vital.diastolic,
    pulse: vital.pulse,
    // Prisma Decimal -> plain number (Decimal(4,1) fits a double exactly enough).
    temperatureC: vital.temperatureC.toNumber(),
    spo2: vital.spo2,
    recordedById: vital.recordedById,
    recordedByName: vital.recordedByName,
    recordedAt: vital.recordedAt.toISOString(),
  };
}
