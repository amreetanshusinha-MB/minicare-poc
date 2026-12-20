import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { setupApp } from './../src/setup-app.js';

// Needs the docker-compose Postgres running.
describe('API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health reports the database as up', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok', db: 'up' });
  });

  it('GET /api/me without a token is 401 with a Bearer challenge', () => {
    return request(app.getHttpServer())
      .get('/api/me')
      .expect(401)
      .expect('WWW-Authenticate', 'Bearer realm="minicare"');
  });

  it('runs JwtAuthGuard before PermissionsGuard: no token on a permission route is 401, not 403', () => {
    return request(app.getHttpServer()).get('/api/patients').expect(401);
  });
});
