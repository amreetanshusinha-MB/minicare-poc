import { ApiProperty } from '@nestjs/swagger';

export class VitalSignDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  patientId: string;

  @ApiProperty({ example: 118 })
  systolic: number;

  @ApiProperty({ example: 76 })
  diastolic: number;

  @ApiProperty({ example: 72 })
  pulse: number;

  @ApiProperty({ type: Number, example: 36.8, description: 'Plain JSON number' })
  temperatureC: number;

  @ApiProperty({ type: Number, nullable: true, example: 98 })
  spo2: number | null;

  @ApiProperty({ description: 'Keycloak sub of the recording nurse (from their token)' })
  recordedById: string;

  @ApiProperty({ example: 'Ravi Kulkarni' })
  recordedByName: string;

  @ApiProperty({ format: 'date-time' })
  recordedAt: string;
}
