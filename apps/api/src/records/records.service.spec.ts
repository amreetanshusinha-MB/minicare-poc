import { Logger } from '@nestjs/common';
import { PATIENT_SCOPES } from '../auth/access-policy.service.js';
import { makeUser } from '../auth/testing/users.js';
import type { PatientsService } from '../patients/patients.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { CreateRecordDto } from './dto/create-record.dto.js';
import { RecordsService } from './records.service.js';

const P1 = 'a1000000-0000-4000-8000-000000000001';

describe('RecordsService.create', () => {
  const create = vi.fn();
  const assertAccessible = vi.fn();
  const service = new RecordsService(
    { medicalRecord: { create } } as unknown as PrismaService,
    { assertAccessible } as unknown as PatientsService,
  );
  const doctor = { ...makeUser(['doctor']), sub: 'doctor-sub', name: 'Asha Mehta' };

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    create.mockReset().mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'new-id', createdAt: new Date('2026-12-20T10:00:00Z'), ...data }),
    );
    assertAccessible.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('takes the author from the user, ignoring any author smuggled into the DTO', async () => {
    // Simulate a DTO that somehow carries extra fields (the pipe normally rejects them).
    const dto = {
      type: 'NOTE',
      title: 'T',
      content: 'C',
      authorId: 'attacker',
      authorName: 'Someone Else',
      patientId: 'other-patient',
    } as unknown as CreateRecordDto;

    const result = await service.create(doctor, P1, dto);

    expect(create).toHaveBeenCalledWith({
      data: { patientId: P1, type: 'NOTE', title: 'T', content: 'C', authorId: 'doctor-sub', authorName: 'Asha Mehta' },
    });
    expect(result).toMatchObject({ authorId: 'doctor-sub', authorName: 'Asha Mehta', patientId: P1 });
  });

  it('falls back to the username when the token has no name', async () => {
    await service.create({ ...doctor, name: null, username: 'doctor1' }, P1, { type: 'NOTE', title: 'T', content: 'C' });
    expect(create.mock.calls[0]?.[0]).toMatchObject({ data: { authorName: 'doctor1' } });
  });

  it('checks access with the record-write scope before writing', async () => {
    assertAccessible.mockRejectedValue(new Error('404'));
    await expect(service.create(doctor, P1, { type: 'NOTE', title: 'T', content: 'C' })).rejects.toThrow('404');
    expect(assertAccessible).toHaveBeenCalledWith(doctor, P1, PATIENT_SCOPES.recordWrite);
    expect(create).not.toHaveBeenCalled();
  });

  it('logs an audit line with ids only (no title/content/name)', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    await service.create(doctor, P1, { type: 'DIAGNOSIS', title: 'Secret title', content: 'Secret content' });
    const line = String(log.mock.calls[0]?.[0]);
    expect(line).toBe(`record.create sub=doctor-sub patientId=${P1} recordId=new-id`);
  });
});
