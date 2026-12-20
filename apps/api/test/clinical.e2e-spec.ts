import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { JWKS } from '../src/auth/auth.constants.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';
import { createTestIssuer, PERSONAS, type PersonaName } from './support/tokens.js';

// Full stack against the docker-compose Postgres (seeded), with Keycloak
// replaced by a local signing key. Rows created here are deleted afterwards.
const P1 = 'a1000000-0000-4000-8000-000000000001';
const P2 = 'a1000000-0000-4000-8000-000000000002';

describe('Records & vitals (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let tokenFor: (persona: PersonaName) => Promise<string>;
  const createdRecordIds: string[] = [];
  const createdVitalIds: string[] = [];

  beforeAll(async () => {
    const issuer = process.env['KEYCLOAK_ISSUER'] ?? 'http://localhost:8080/realms/minicare';
    const testIssuer = await createTestIssuer(issuer);
    tokenFor = testIssuer.tokenFor;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(JWKS)
      .useValue(testIssuer.jwks)
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    expect(app.get(ConfigService).get('KEYCLOAK_ISSUER')).toBe(issuer);
  });

  afterAll(async () => {
    await prisma.medicalRecord.deleteMany({ where: { id: { in: createdRecordIds } } });
    await prisma.vitalSign.deleteMany({ where: { id: { in: createdVitalIds } } });
    await app.close();
  });

  const as = async (persona: PersonaName) => ({ Authorization: `Bearer ${await tokenFor(persona)}` });

  it('doctor creates a DIAGNOSIS; author comes from the token; patient1 sees it in their records', async () => {
    const created = await request(app.getHttpServer())
      .post(`/api/patients/${P1}/records`)
      .set(await as('doctor1'))
      .send({ type: 'DIAGNOSIS', title: '  e2e diagnosis  ', content: 'Created by e2e test.' })
      .expect(201);
    createdRecordIds.push(created.body.id);
    expect(created.body).toMatchObject({
      patientId: P1,
      type: 'DIAGNOSIS',
      title: 'e2e diagnosis',
      authorId: PERSONAS.doctor1.sub,
      authorName: PERSONAS.doctor1.name,
    });

    const own = await request(app.getHttpServer())
      .get(`/api/patients/${P1}/records?type=DIAGNOSIS&limit=1`)
      .set(await as('patient1'))
      .expect(200);
    expect(own.body).toHaveLength(1);
    expect(own.body[0]).toMatchObject({ id: created.body.id, authorName: 'Asha Mehta' }); // newest first
  });

  it('nurse records vitals; temperatureC is a JSON number; listed newest first', async () => {
    const created = await request(app.getHttpServer())
      .post(`/api/patients/${P1}/vitals`)
      .set(await as('nurse1'))
      .send({ systolic: 121, diastolic: 79, pulse: 70, temperatureC: 36.9, spo2: 99 })
      .expect(201);
    createdVitalIds.push(created.body.id);
    expect(created.body).toMatchObject({
      temperatureC: 36.9,
      recordedById: PERSONAS.nurse1.sub,
      recordedByName: 'Ravi Kulkarni',
    });
    expect(typeof created.body.temperatureC).toBe('number');

    const list = await request(app.getHttpServer())
      .get(`/api/patients/${P1}/vitals`)
      .set(await as('doctor1'))
      .expect(200);
    expect(list.body[0].id).toBe(created.body.id);
  });

  it('rejects an author in the body with 400 (never trusted)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/patients/${P1}/records`)
      .set(await as('doctor1'))
      .send({ type: 'NOTE', title: 't', content: 'c', authorName: 'Someone Else' })
      .expect(400);
    expect(res.body.message).toContain('property authorName should not exist');
  });

  it('enforces write permissions and ownership', async () => {
    const note = { type: 'NOTE', title: 't', content: 'c' };
    const vitals = { systolic: 120, diastolic: 80, pulse: 70, temperatureC: 36.6 };
    await request(app.getHttpServer()).post(`/api/patients/${P1}/records`).set(await as('nurse1')).send(note).expect(403);
    await request(app.getHttpServer()).post(`/api/patients/${P1}/records`).set(await as('patient1')).send(note).expect(403);
    await request(app.getHttpServer()).post(`/api/patients/${P1}/vitals`).set(await as('doctor1')).send(vitals).expect(403);
    await request(app.getHttpServer()).get(`/api/patients/${P2}/records`).set(await as('patient1')).expect(404);
    await request(app.getHttpServer())
      .post(`/api/patients/00000000-0000-4000-8000-000000000000/records`)
      .set(await as('doctor1'))
      .send(note)
      .expect(404);
  });
});
