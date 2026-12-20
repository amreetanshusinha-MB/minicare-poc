import { validateEnv } from './env.validation.js';

const valid = {
  PORT: '3000',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/minicare',
  CORS_ORIGIN: 'http://localhost:5173',
  KEYCLOAK_ISSUER: 'http://localhost:8080/realms/minicare',
  KEYCLOAK_AUDIENCE: 'minicare-api',
};

describe('validateEnv', () => {
  it('accepts a complete config and coerces PORT to a number', () => {
    expect(validateEnv(valid).PORT).toBe(3000);
  });

  it('defaults PORT to 3000', () => {
    const { PORT: _ignored, ...rest } = valid;
    expect(validateEnv(rest).PORT).toBe(3000);
  });

  it('fails fast naming the missing variable', () => {
    const { KEYCLOAK_ISSUER: _ignored, ...rest } = valid;
    expect(() => validateEnv(rest)).toThrow(/KEYCLOAK_ISSUER/);
  });
});
