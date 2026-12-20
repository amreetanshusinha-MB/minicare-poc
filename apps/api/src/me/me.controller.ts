import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AnyAuthenticated } from '../auth/access-rules.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { MeResponseDto } from './dto/me-response.dto.js';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  @Get()
  @AnyAuthenticated()
  @ApiOkResponse({ type: MeResponseDto })
  @ApiUnauthorizedResponse({ description: 'Missing, invalid or expired token' })
  getMe(@CurrentUser() user: AuthUser): MeResponseDto {
    // Explicit mapping: only these fields leave the API.
    const { sub, username, name, email, roles, permissions, patientId } = user;
    return { sub, username, name, email, roles, permissions, patientId };
  }
}
