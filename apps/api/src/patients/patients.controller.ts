import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RequirePermissions } from '../auth/access-rules.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ListPatientsQueryDto } from './dto/list-patients-query.dto.js';
import { PatientListItemDto } from './dto/patient-list-item.dto.js';
import { PatientProfileDto } from './dto/patient-profile.dto.js';
import { PatientsService } from './patients.service.js';

@ApiTags('patients')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing, invalid or expired token' })
@Controller('patients')
export class PatientsController {
  constructor(private readonly patients: PatientsService) {}

  @Get()
  @RequirePermissions('patient:read')
  @ApiOkResponse({ type: PatientListItemDto, isArray: true })
  @ApiForbiddenResponse({ description: 'Staff only (needs patient:read)' })
  list(@Query() query: ListPatientsQueryDto): Promise<PatientListItemDto[]> {
    return this.patients.list(query.search);
  }

  // Must stay above ':id' so "me" is not parsed as an id.
  @Get('me')
  @RequirePermissions('patient:read:own')
  @ApiOkResponse({ type: PatientProfileDto })
  @ApiForbiddenResponse({ description: 'Patients only (needs patient:read:own)' })
  @ApiNotFoundResponse({ description: 'Login is not linked to a patient' })
  getOwn(@CurrentUser() user: AuthUser): Promise<PatientProfileDto> {
    return this.patients.getOwn(user);
  }

  @Get(':id')
  @RequirePermissions('patient:read', 'patient:read:own')
  @ApiOkResponse({ type: PatientProfileDto })
  @ApiBadRequestResponse({ description: 'id is not a UUID' })
  @ApiNotFoundResponse({ description: 'No such patient, or not yours (same response)' })
  getById(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PatientProfileDto> {
    return this.patients.getById(user, id);
  }
}
