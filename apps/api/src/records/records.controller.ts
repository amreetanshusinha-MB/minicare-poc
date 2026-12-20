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
import { CreateRecordDto } from './dto/create-record.dto.js';
import { ListRecordsQueryDto } from './dto/list-records-query.dto.js';
import { MedicalRecordDto } from './dto/medical-record.dto.js';
import { RecordsService } from './records.service.js';

/** Append-only: there are deliberately no PUT/PATCH/DELETE routes. */
@ApiTags('records')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing, invalid or expired token' })
@ApiNotFoundResponse({ description: 'No such patient, or not yours (same response)' })
@Controller('patients/:id/records')
export class RecordsController {
  constructor(private readonly records: RecordsService) {}

  @Get()
  @RequirePermissions('record:read', 'record:read:own')
  @ApiOkResponse({ type: MedicalRecordDto, isArray: true, description: 'Newest first' })
  list(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) patientId: string,
    @Query() query: ListRecordsQueryDto,
  ): Promise<MedicalRecordDto[]> {
    return this.records.list(user, patientId, query);
  }

  @Post()
  @RequirePermissions('record:write')
  @ApiCreatedResponse({ type: MedicalRecordDto })
  @ApiBadRequestResponse({ description: 'Invalid body, or a field the client may not set (e.g. authorId)' })
  @ApiForbiddenResponse({ description: 'Doctors only (needs record:write)' })
  create(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) patientId: string,
    @Body() dto: CreateRecordDto,
  ): Promise<MedicalRecordDto> {
    return this.records.create(user, patientId, dto);
  }
}
