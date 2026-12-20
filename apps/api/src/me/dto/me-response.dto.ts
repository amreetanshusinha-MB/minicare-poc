import { ApiProperty } from '@nestjs/swagger';
import { PERSONAS, type Persona } from '../../auth/auth-user.js';

export class MeResponseDto {
  @ApiProperty({ example: '33333333-3333-4333-8333-333333333331', description: 'Keycloak user id (token sub)' })
  sub: string;

  @ApiProperty({ example: 'patient1' })
  username: string;

  @ApiProperty({ type: String, nullable: true, example: 'Neha Sharma' })
  name: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'patient1@minicare.local' })
  email: string | null;

  @ApiProperty({ enum: PERSONAS, isArray: true, example: ['patient'] })
  roles: Persona[];

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    example: 'a1000000-0000-4000-8000-000000000001',
    description: 'Linked Patient id for patient users; null for staff or unlinked users',
  })
  patientId: string | null;
}
