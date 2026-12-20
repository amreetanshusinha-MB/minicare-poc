import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { LimitQueryDto } from '../../common/limit-query.dto.js';
import { RecordType } from '../../generated/prisma/enums.js';

export class ListRecordsQueryDto extends LimitQueryDto {
  @ApiPropertyOptional({ enum: RecordType })
  @IsOptional()
  @IsEnum(RecordType)
  type?: RecordType;
}
