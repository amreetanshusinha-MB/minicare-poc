import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, Length } from 'class-validator';
import { Trim } from '../../common/trim.js';
import { RecordType } from '../../generated/prisma/enums.js';

/**
 * What a doctor may send. The author (authorId/authorName) is NOT here: it is
 * taken from the verified token, and sending it is rejected (400).
 */
export class CreateRecordDto {
  @ApiProperty({ enum: RecordType, example: RecordType.DIAGNOSIS })
  @IsEnum(RecordType)
  type: RecordType;

  @ApiProperty({ minLength: 1, maxLength: 120, example: 'Vitamin D deficiency' })
  @Trim()
  @IsString()
  @Length(1, 120)
  title: string;

  @ApiProperty({ minLength: 1, maxLength: 5000, example: '25-OH vitamin D 14 ng/mL. Start cholecalciferol 60,000 IU weekly for 8 weeks.' })
  @Trim()
  @IsString()
  @Length(1, 5000)
  content: string;
}
