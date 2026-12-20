import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RequirePermissions } from '../auth/access-rules.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { LimitQueryDto } from '../common/limit-query.dto.js';
import { CreateVitalsDto } from './dto/create-vitals.dto.js';
import { VitalSignDto } from './dto/vital-sign.dto.js';
import { VitalsService } from './vitals.service.js';

/** Append-only: there are deliberately no PUT/PATCH/DELETE routes. */
@ApiTags('vitals')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing, invalid or expired token' })
@ApiNotFoundResponse({ description: 'No such patient, or not yours (same response)' })
@Controller('patients/:id/vitals')
export class VitalsController {
  constructor(private readonly vitals: VitalsService) {}

  // Vitals are part of the medical record, so reading uses the record permissions.
  @Get()
  @RequirePermissions('record:read', 'record:read:own')
  @ApiOkResponse({ type: VitalSignDto, isArray: true, description: 'Newest first (by recordedAt)' })
  list(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) patientId: string,
    @Query() query: LimitQueryDto,
  ): Promise<VitalSignDto[]> {
    return this.vitals.list(user, patientId, query);
  }

  @Post()
  @RequirePermissions('vitals:write')
  @ApiCreatedResponse({ type: VitalSignDto })
  @ApiBadRequestResponse({ description: 'Out-of-range values, diastolic >= systolic, future recordedAt, or a server-owned field' })
  @ApiForbiddenResponse({ description: 'Nurses only (needs vitals:write)' })
  create(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) patientId: string,
    @Body() dto: CreateVitalsDto,
  ): Promise<VitalSignDto> {
    return this.vitals.create(user, patientId, dto);
  }
}
