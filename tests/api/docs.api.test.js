// HTTP tests of the Week 15 documentation endpoints.
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');
const gameInfo = require('../../src/config/game-info');

afterAll(() => sequelize.close());

test('GET /openapi.json is an OpenAPI 3 document with the package version', async () => {
  const res = await request(app).get('/api/v1/openapi.json');
  expect(res.status).toBe(200);
  expect(res.body.openapi).toMatch(/^3\./);
  expect(res.body.info.version).toBe(require('../../package.json').version);
});

test('every documented operation has a summary and at least one response', async () => {
  const { body } = await request(app).get('/api/v1/openapi.json');
  const operations = Object.entries(body.paths).flatMap(([url, item]) => Object.entries(item)
    .filter(([verb]) => ['get', 'post', 'put', 'patch', 'delete'].includes(verb))
    .map(([verb, op]) => ({ name: `${verb.toUpperCase()} ${url}`, op })));
  expect(operations.length).toBeGreaterThanOrEqual(15);
  operations.forEach(({ name, op }) => {
    expect({ name, summary: Boolean(op.summary) }).toEqual({ name, summary: true });
    expect(Object.keys(op.responses || {}).length).toBeGreaterThan(0);
  });
});

test('GET /docs/ shows Swagger UI', async () => {
  const res = await request(app).get('/api/v1/docs/');
  expect(res.status).toBe(200);
  expect(res.text).toMatch(/swagger/i);
});

test('public game info succeeds and matches its documented response', async () => {
  const { body: spec } = await request(app).get('/api/v1/openapi.json');
  const operation = spec.paths['/game-info'].get;
  const res = await request(app).get('/api/v1/game-info');

  expect(operation.security).toBeUndefined();
  expect(operation.responses['200'].content['application/json'].example).toEqual(gameInfo);
  expect(res.status).toBe(200);
  expect(res.body).toEqual(operation.responses['200'].content['application/json'].example);
});

test('protected account succeeds with a bearer token and documents missing-token failure', async () => {
  const { body: spec } = await request(app).get('/api/v1/openapi.json');
  const operation = spec.paths['/auth/me'].get;
  const token = await bearer('2099-0002');
  const authorized = await request(app).get('/api/v1/auth/me').set('Authorization', token);
  const unauthorized = await request(app).get('/api/v1/auth/me');

  expect(operation.security).toContainEqual({ bearerAuth: [] });
  expect(operation.responses).toHaveProperty('200');
  expect(operation.responses).toHaveProperty('401');
  expect(authorized.status).toBe(200);
  expect(authorized.body.user.school_id).toBe('2099-0002');
  expect(unauthorized.status).toBe(401);
  expect(unauthorized.body.error.code).toBe('AUTH_REQUIRED');
});
