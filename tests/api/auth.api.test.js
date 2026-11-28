// HTTP tests for accounts: register, login, /auth/me. Each test makes its own new school ID.
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

let counter = 1000 + (Date.now() % 4000);
const newAccount = (extra = {}) => {
  counter += 1;
  return { school_id: `2096-${counter}`, full_name: 'Test Person', email: `test${counter}@demo.test`, password: 'Secret-pass-1', ...extra };
};

describe('POST /auth/register', () => {
  test('201: creates a PLAYER and never returns the password or its hash', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(newAccount());
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('PLAYER');
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  test('201: a request that asks for the ADMIN role still gets PLAYER', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(newAccount({ role: 'ADMIN' }));
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('PLAYER');
  });

  test('409 SCHOOL_ID_TAKEN: the same school ID twice', async () => {
    const account = newAccount();
    await request(app).post('/api/v1/auth/register').send(account);
    const res = await request(app).post('/api/v1/auth/register').send({ ...account, email: 'other@demo.test' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SCHOOL_ID_TAKEN');
  });

  test('409 EMAIL_TAKEN: the same email twice', async () => {
    const first = newAccount();
    await request(app).post('/api/v1/auth/register').send(first);
    const res = await request(app).post('/api/v1/auth/register').send(newAccount({ email: first.email }));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  test('400 VALIDATION_FAILED: a weak password', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(newAccount({ password: 'short' }));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('400 VALIDATION_FAILED: a school ID in the wrong format', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(newAccount({ school_id: 'abc' }));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('POST /auth/login and GET /auth/me', () => {
  test('200: a seeded account logs in and /auth/me shows it', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ school_id: '2099-0002', password: 'CrosswordDemo2026!' });
    expect(login.status).toBe(200);
    expect(login.body).toMatchObject({ token_type: 'Bearer', user: { school_id: '2099-0002', role: 'PLAYER' } });

    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.school_id).toBe('2099-0002');
  });

  test('401 INVALID_CREDENTIALS: a wrong password and an unknown school ID look the same', async () => {
    const wrong = await request(app).post('/api/v1/auth/login').send({ school_id: '2099-0002', password: 'not-the-password' });
    const unknown = await request(app).post('/api/v1/auth/login').send({ school_id: '2099-9998', password: 'not-the-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  test('401 AUTH_REQUIRED: /auth/me without a token', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  test('401 INVALID_TOKEN: a changed token', async () => {
    const good = await bearer('2099-0002');
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `${good}x`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  test('401: the old X-Demo-User header no longer logs anyone in', async () => {
    const res = await request(app).get('/api/v1/auth/me').set('X-Demo-User', '2099-0001');
    expect(res.status).toBe(401);
  });
});
