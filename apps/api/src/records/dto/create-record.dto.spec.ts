import { LimitQueryDto } from '../../common/limit-query.dto.js';
import { validateAs } from '../../common/testing/validate.js';
import { CreateRecordDto } from './create-record.dto.js';
import { ListRecordsQueryDto } from './list-records-query.dto.js';

const valid = { type: 'NOTE', title: 'Follow-up', content: 'Doing well.' };

async function errorsFor(body: Record<string, unknown>): Promise<string[]> {
  const result = await validateAs(CreateRecordDto, body);
  return result.ok ? [] : result.errors;
}

describe('CreateRecordDto', () => {
  it('accepts a valid body and trims title/content', async () => {
    const result = await validateAs(CreateRecordDto, { ...valid, title: '  Follow-up  ', content: '\n Doing well. \n' });
    expect(result).toMatchObject({ ok: true, value: { title: 'Follow-up', content: 'Doing well.' } });
  });

  it('type must be NOTE or DIAGNOSIS', async () => {
    expect(await errorsFor({ ...valid, type: 'DIAGNOSIS' })).toEqual([]);
    expect((await errorsFor({ ...valid, type: 'PRESCRIPTION' })).join()).toMatch('type must be one of');
  });

  it('title: 1–120 chars after trimming', async () => {
    expect(await errorsFor({ ...valid, title: 'x'.repeat(120) })).toEqual([]);
    expect((await errorsFor({ ...valid, title: 'x'.repeat(121) })).join()).toMatch('title');
    expect((await errorsFor({ ...valid, title: '   ' })).join()).toMatch('title');
  });

  it('content: 1–5000 chars after trimming', async () => {
    expect(await errorsFor({ ...valid, content: 'x'.repeat(5000) })).toEqual([]);
    expect((await errorsFor({ ...valid, content: 'x'.repeat(5001) })).join()).toMatch('content');
    expect((await errorsFor({ ...valid, content: '' })).join()).toMatch('content');
  });

  it('rejects missing fields', async () => {
    const errors = await errorsFor({});
    expect(errors.join()).toMatch(/type/);
    expect(errors.join()).toMatch(/title/);
    expect(errors.join()).toMatch(/content/);
  });

  it('rejects server-owned fields: author comes from the token, not the body', async () => {
    expect(await errorsFor({ ...valid, authorId: '11111111-1111-4111-8111-111111111111' })).toContain(
      'property authorId should not exist',
    );
    expect(await errorsFor({ ...valid, authorName: 'Someone Else' })).toContain(
      'property authorName should not exist',
    );
    expect(await errorsFor({ ...valid, createdAt: '2020-01-01' })).toContain('property createdAt should not exist');
  });
});

describe('list query DTOs', () => {
  it('limit defaults to 20, is parsed from the query string, and is capped at 100', async () => {
    expect(await validateAs(LimitQueryDto, {}, 'query')).toMatchObject({ ok: true, value: { limit: 20 } });
    expect(await validateAs(LimitQueryDto, { limit: '5' }, 'query')).toMatchObject({ ok: true, value: { limit: 5 } });
    expect(await validateAs(LimitQueryDto, { limit: '100' }, 'query')).toMatchObject({ ok: true });
    expect(await validateAs(LimitQueryDto, { limit: '101' }, 'query')).toMatchObject({ ok: false });
    expect(await validateAs(LimitQueryDto, { limit: '0' }, 'query')).toMatchObject({ ok: false });
    expect(await validateAs(LimitQueryDto, { limit: 'abc' }, 'query')).toMatchObject({ ok: false });
  });

  it('records ?type= must be a RecordType', async () => {
    expect(await validateAs(ListRecordsQueryDto, { type: 'DIAGNOSIS' }, 'query')).toMatchObject({ ok: true });
    expect(await validateAs(ListRecordsQueryDto, { type: 'nope' }, 'query')).toMatchObject({ ok: false });
  });
});
