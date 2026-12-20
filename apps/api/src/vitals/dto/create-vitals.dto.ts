import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsISO8601, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { IsLessThanProperty, IsNotInFuture } from '../../common/validators.js';

/**
 * What a nurse may send. recordedById/recordedByName are NOT here: they come
 * from the verified token, and sending them is rejected (400).
 */
export class CreateVitalsDto {
  @ApiProperty({ minimum: 50, maximum: 260, example: 118, description: 'mmHg' })
  @IsInt()
  @Min(50)
  @Max(260)
  systolic: number;

  @ApiProperty({ minimum: 30, maximum: 160, example: 76, description: 'mmHg, must be < systolic' })
  @IsInt()
  @Min(30)
  @Max(160)
  @IsLessThanProperty('systolic')
  diastolic: number;

  @ApiProperty({ minimum: 20, maximum: 250, example: 72, description: 'beats/min' })
  @IsInt()
  @Min(20)
  @Max(250)
  pulse: number;

  @ApiProperty({ minimum: 30, maximum: 45, example: 36.8, description: '°C, at most one decimal' })
  @IsNumber({ maxDecimalPlaces: 1, allowNaN: false, allowInfinity: false })
  @Min(30)
  @Max(45)
  temperatureC: number;

  @ApiPropertyOptional({ minimum: 50, maximum: 100, example: 98, description: '%' })
  @IsOptional()
  @IsInt()
  @Min(50)
  @Max(100)
  spo2?: number;

  @ApiPropertyOptional({
    format: 'date-time',
    example: '2026-12-20T09:30:00Z',
    description: 'When measured. Defaults to now; must not be in the future.',
  })
  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @IsNotInFuture()
  recordedAt?: string;
}
