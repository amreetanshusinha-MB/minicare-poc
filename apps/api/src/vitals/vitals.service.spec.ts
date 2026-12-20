import { Logger } from '@nestjs/common';
import { PATIENT_SCOPES } from '../auth/access-policy.service.js';
import { makeUser } from '../auth/testing/users.js';
import { Prisma } from '../generated/prisma/client.js';
import type { PatientsService } from '../patients/patients.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { CreateVitalsDto } from './dto/create-vitals.dto.js';
import { VitalsService } from './vitals.service.js';

const P1 = 'a1000000-0000-4000-8000-000000000001';

describe('VitalsService.create', () => {
  const create = vi.fn();
  const assertAccessible = vi.fn();
  const service = new VitalsService(
    { vitalSign: { create } } as unknown as PrismaService,
    { assertAccessible } as unknown as PatientsService,
  );
  const nurse = { ...makeUser(['nurse']), sub: 'nurse-sub', name: 'Ravi Kulkarni' };
  const body = { systolic: 120, diastolic: 80, pulse: 72, temperatureC: 36.8 };

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    // Mimic Postgres: temperatureC comes back as a Prisma Decimal.
    create.mockReset().mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'vit-id', ...data, temperatureC: new Prisma.Decimal(String(data['temperatureC'])) }),
    );
    assertAccessible.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  /** The `data` passed to prisma.vitalSign.create in the first call. */
  function createdData<T = Record<string, unknown>>(): T {
    const call = create.mock.calls[0] as [{ data: T }] | undefined;
    if (!call) throw new Error('prisma.vitalSign.create was not called');
    return call[0].data;
  }

  it('takes the recorder from the user, ignoring any recorder smuggled into the DTO', async () => {
    const dto = { ...body, recordedById: 'attacker', recordedByName: 'Someone Else' } as unknown as CreateVitalsDto;
    await service.create(nurse, P1, dto);
    const data = createdData();
    expect(data).toMatchObject({ recordedById: 'nurse-sub', recordedByName: 'Ravi Kulkarni', patientId: P1 });
    expect(Object.keys(data).sort()).toEqual(
      ['diastolic', 'patientId', 'pulse', 'recordedAt', 'recordedById', 'recordedByName', 'spo2', 'systolic', 'temperatureC'].sort(),
    );
  });

  it('defaults recordedAt to now and spo2 to null', async () => {
    const before = Date.now();
    await service.create(nurse, P1, body as CreateVitalsDto);
    const data = createdData<{ recordedAt: Date; spo2: unknown }>();
    expect(data.recordedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(data.spo2).toBeNull();
  });

  it('uses the given recordedAt', async () => {
    await service.create(nurse, P1, { ...body, recordedAt: '2026-12-01T08:00:00Z' } as CreateVitalsDto);
    const data = createdData<{ recordedAt: Date }>();
    expect(data.recordedAt.toISOString()).toBe('2026-12-01T08:00:00.000Z');
  });

  it('returns temperatureC as a plain number', async () => {
    const result = await service.create(nurse, P1, body as CreateVitalsDto);
    expect(result.temperatureC).toBe(36.8);
    expect(typeof result.temperatureC).toBe('number');
  });

  it('checks access with the vitals-write scope before writing', async () => {
    assertAccessible.mockRejectedValue(new Error('404'));
    await expect(service.create(nurse, P1, body as CreateVitalsDto)).rejects.toThrow('404');
    expect(assertAccessible).toHaveBeenCalledWith(nurse, P1, PATIENT_SCOPES.vitalsWrite);
    expect(create).not.toHaveBeenCalled();
  });
});
