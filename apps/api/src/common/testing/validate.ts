import { BadRequestException, type Type } from '@nestjs/common';
import { createValidationPipe } from '../validation.js';

/**
 * Run a payload through the app's real ValidationPipe.
 * Returns the DTO instance, or the list of error messages on a 400.
 */
export async function validateAs<T>(
  metatype: Type<T>,
  value: unknown,
  type: 'body' | 'query' = 'body',
): Promise<{ ok: true; value: T } | { ok: false; errors: string[] }> {
  try {
    const result = (await createValidationPipe().transform(value, { type, metatype })) as T;
    return { ok: true, value: result };
  } catch (error) {
    if (!(error instanceof BadRequestException)) throw error;
    const body = error.getResponse() as { message: string[] | string };
    return { ok: false, errors: ([] as string[]).concat(body.message) };
  }
}
