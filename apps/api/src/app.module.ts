import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { validateEnv } from './config/env.validation.js';
import { HealthModule } from './health/health.module.js';
import { MeModule } from './me/me.module.js';
import { PatientsModule } from './patients/patients.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RecordsModule } from './records/records.module.js';
import { VitalsModule } from './vitals/vitals.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    PrismaModule,
    AuthModule, // global JwtAuthGuard + PermissionsGuard: every route needs an access rule
    HealthModule,
    MeModule,
    PatientsModule,
    RecordsModule,
    VitalsModule,
  ],
})
export class AppModule {}
