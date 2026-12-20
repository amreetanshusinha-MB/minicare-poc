import { Transform } from 'class-transformer';

/** Trim string input before validation (non-strings pass through to fail @IsString). */
export const Trim = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));
