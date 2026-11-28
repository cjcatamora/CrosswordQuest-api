// HTTP tests: the browser rules (CORS) and the safe headers (helmet).
const { app, request } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

const listed = process.env.CORS_ORIGINS.split(',')[0].trim();
const ask = (origin) =>
  request(app).options('/api/v1/health').set('Origin', origin).set('Access-Control-Request-Method', 'GET');

test('a listed origin gets access-control-allow-origin', async () => {
  const res = await ask(listed);
  expect(res.headers['access-control-allow-origin']).toBe(listed);
});

test('an origin that is not listed gets no permission', async () => {
  const res = await ask('http://not-listed.test');
  expect(res.headers['access-control-allow-origin']).toBeUndefined();
});

test('a request with no origin (curl, Postman) is not blocked', async () => {
  const res = await request(app).get('/api/v1/health');
  expect(res.status).toBe(200);
});

test('helmet adds safe headers and hides X-Powered-By', async () => {
  const res = await request(app).get('/api/v1/health');
  expect(res.headers['x-content-type-options']).toBe('nosniff');
  expect(res.headers['x-powered-by']).toBeUndefined();
});
