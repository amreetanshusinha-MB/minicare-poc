import { ApiProperty } from '@nestjs/swagger';
import { RecordType } from '../../generated/prisma/enums.js';

export class MedicalRecordDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  patientId: string;

  @ApiProperty({ enum: RecordType })
  type: RecordType;

  @ApiProperty({ example: 'Iron-deficiency anaemia (mild)' })
  title: string;

  @ApiProperty()
  content: string;

  @ApiProperty({ description: 'Keycloak sub of the authoring doctor (from their token)' })
  authorId: string;

  @ApiProperty({ example: 'Asha Mehta' })
  authorName: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;
}
