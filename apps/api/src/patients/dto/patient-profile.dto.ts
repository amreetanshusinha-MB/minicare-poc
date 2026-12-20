import { ApiProperty } from '@nestjs/swagger';
import { Gender } from '../../generated/prisma/enums.js';

export class PatientProfileDto {
  @ApiProperty({ format: 'uuid', example: 'a1000000-0000-4000-8000-000000000001' })
  id: string;

  @ApiProperty({ example: 'Neha' })
  firstName: string;

  @ApiProperty({ example: 'Sharma' })
  lastName: string;

  @ApiProperty({ example: 'Neha Sharma' })
  name: string;

  @ApiProperty({ enum: Gender, example: Gender.FEMALE })
  gender: Gender;

  @ApiProperty({ format: 'date', example: '1991-03-14' })
  dateOfBirth: string;

  @ApiProperty({ example: 35 })
  age: number;

  @ApiProperty({ type: String, nullable: true, example: '+91 90000 00001' })
  phone: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'B+' })
  bloodGroup: string | null;

  @ApiProperty({ description: 'Whether the patient has a Keycloak login', example: true })
  hasLogin: boolean;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt: string;
}
