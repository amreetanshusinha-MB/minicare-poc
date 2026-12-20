import { ValidationPipe } from '@nestjs/common';

/**
 * The one ValidationPipe configuration, used globally and in tests.
 * - whitelist + forbidNonWhitelisted: unknown body/query fields are a 400,
 *   so clients cannot smuggle in server-owned fields such as authorId.
 * - transform: payloads become DTO class instances (defaults, @Type, @Transform).
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
}
