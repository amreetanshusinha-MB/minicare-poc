import { validateAs } from '../../common/testing/validate.js';
import { CreateVitalsDto } from './create-vitals.dto.js';

const valid = { systolic: 120, diastolic: 80, pulse: 72, temperatureC: 36.8, spo2: 98 };

async function errorsFor(body: Record<string, unknown>): Promise<string[]> {
  const result = await validateAs(CreateVitalsDto, body);
  return result.ok ? [] : result.errors;
}

describe('CreateVitalsDto', () => {
  it('accepts a valid body; spo2 and recordedAt are optional', async () => {
    expect(await errorsFor(valid)).toEqual([]);
    const { spo2: _spo2, ...withoutSpo2 } = valid;
    expect(await errorsFor(withoutSpo2)).toEqual([]);
  });

  it.each([
    ['systolic', 50, 260],
    ['pulse', 20, 250],
    ['temperatureC', 30, 45],
    ['spo2', 50, 100],
  ] as const)('%s: accepts %d and %d, rejects just outside', async (field, min, max) => {
    // Keep diastolic below systolic when probing systolic's lower bound.
    const base = field === 'systolic' ? { ...valid, diastolic: 40 } : valid;
    expect(await errorsFor({ ...base, [field]: min })).toEqual([]);
    expect(await errorsFor({ ...base, [field]: max })).toEqual([]);
    const step = field === 'temperatureC' ? 0.1 : 1;
    expect((await errorsFor({ ...base, [field]: min - step })).join()).toMatch(field);
    expect((await errorsFor({ ...base, [field]: max + step })).join()).toMatch(field);
  });

  it('diastolic: 30–160 range', async () => {
    expect(await errorsFor({ ...valid, diastolic: 30 })).toEqual([]);
    expect(await errorsFor({ ...valid, diastolic: 29 })).toContain('diastolic must not be less than 30');
    expect(await errorsFor({ ...valid, systolic: 200, diastolic: 161 })).toContain(
      'diastolic must not be greater than 160',
    );
  });

  it('rejects diastolic >= systolic', async () => {
    expect(await errorsFor({ ...valid, systolic: 80, diastolic: 80 })).toContain(
      'diastolic must be less than systolic',
    );
    expect(await errorsFor({ ...valid, systolic: 80, diastolic: 120 })).toContain(
      'diastolic must be less than systolic',
    );
  });

  it('rejects non-integer pressures/pulse and >1 decimal temperature', async () => {
    expect((await errorsFor({ ...valid, pulse: 72.5 })).join()).toMatch('pulse must be an integer');
    expect((await errorsFor({ ...valid, temperatureC: 36.75 })).join()).toMatch('temperatureC');
    expect(await errorsFor({ ...valid, temperatureC: 36.7 })).toEqual([]);
  });

  it('rejects numbers sent as strings (no implicit conversion in bodies)', async () => {
    expect((await errorsFor({ ...valid, systolic: '120' })).join()).toMatch('systolic');
  });

  it('recordedAt: accepts the past, rejects the future and non-ISO strings', async () => {
    const past = new Date(Date.now() - 3_600_000).toISOString();
    const future = new Date(Date.now() + 3_600_000).toISOString();
    expect(await errorsFor({ ...valid, recordedAt: past })).toEqual([]);
    expect(await errorsFor({ ...valid, recordedAt: future })).toContain('recordedAt must not be in the future');
    expect((await errorsFor({ ...valid, recordedAt: 'yesterday' })).join()).toMatch('recordedAt');
  });

  it('rejects server-owned and unknown fields', async () => {
    expect(await errorsFor({ ...valid, recordedById: 'someone' })).toContain(
      'property recordedById should not exist',
    );
    expect(await errorsFor({ ...valid, recordedByName: 'Someone Else' })).toContain(
      'property recordedByName should not exist',
    );
    expect(await errorsFor({ ...valid, patientId: 'x' })).toContain('property patientId should not exist');
  });
});
