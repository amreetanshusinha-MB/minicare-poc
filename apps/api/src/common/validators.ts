import { registerDecorator, type ValidationArguments, type ValidationOptions } from 'class-validator';

/** Number must be strictly less than another numeric property of the same object. */
export function IsLessThanProperty(property: string, options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'isLessThanProperty',
      target: target.constructor,
      propertyName,
      constraints: [property],
      options: { message: `${propertyName} must be less than ${property}`, ...options },
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          const other = (args.object as Record<string, unknown>)[property];
          // If either is not a number, the field's own @IsInt reports it.
          if (typeof value !== 'number' || typeof other !== 'number') return true;
          return value < other;
        },
      },
    });
}

/** Allowed clock drift between client and server for "not in the future". */
export const FUTURE_TOLERANCE_MS = 60_000;

/** ISO date string must not be later than now (+1 minute clock tolerance). */
export function IsNotInFuture(options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'isNotInFuture',
      target: target.constructor,
      propertyName,
      options: { message: `${propertyName} must not be in the future`, ...options },
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string') return true; // @IsISO8601 reports it
          const time = Date.parse(value);
          return Number.isNaN(time) || time <= Date.now() + FUTURE_TOLERANCE_MS;
        },
      },
    });
}
