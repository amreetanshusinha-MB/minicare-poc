import { z } from 'zod';

/** Every environment variable the API needs. Validated once at startup. */
export const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  CORS_ORIGIN: z.url(),
  KEYCLOAK_ISSUER: z.url(),
  KEYCLOAK_AUDIENCE: z.string().min(1),
});

export type Env = z.infer<typeof envSchema>;

/** Used by ConfigModule: throws a readable error listing every bad variable. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(
      `Invalid environment configuration:\n${problems}\n` +
        'Check apps/api/.env (see .env.example).',
    );
  }
  return result.data;
}
