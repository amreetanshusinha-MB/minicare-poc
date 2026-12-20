import { ApiProperty } from '@nestjs/swagger';
import { Gender } from '../../generated/prisma/enums.js';

export class PatientListItemDto {
  @ApiProperty({ format: 'uuid', example: 'a1000000-0000-4000-8000-000000000001' })
  id: string;

  @ApiProperty({ example: 'Neha Sharma' })
  name: string;

  @ApiProperty({ enum: Gender, example: Gender.FEMALE })
  gender: Gender;

  @ApiProperty({ format: 'date', example: '1991-03-14' })
  dateOfBirth: string;

  @ApiProperty({ example: 35 })
  age: number;
}
