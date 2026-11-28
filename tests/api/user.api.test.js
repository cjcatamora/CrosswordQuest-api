// HTTP tests for the admin-only user routes.
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

let adminToken;
let playerToken;
let newUserId;

beforeAll(async () => {
  adminToken = await bearer('2099-0006'); // the seeded ADMIN
  playerToken = await bearer('2099-0002');
  const school = `2095-${1000 + (Date.now() % 8000)}`;
  const created = await request(app).post('/api/v1/auth/register')
    .send({ school_id: school, full_name: 'Role Test', email: `${school}@demo.test`, password: 'Secret-pass-1' });
  newUserId = created.body.user.user_id;
});

describe('GET /users', () => {
  test('401 AUTH_REQUIRED without a token', async () => {
    const res = await request(app).get('/api/v1/users');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  test('403 FORBIDDEN for a player', async () => {
    const res = await request(app).get('/api/v1/users').set('Authorization', playerToken);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('200 for the admin, and no password hash is shown', async () => {
    const res = await request(app).get('/api/v1/users').set('Authorization', adminToken);
    expect(res.status).toBe(200);
    expect(res.body.users.length).toBeGreaterThanOrEqual(7);
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });
});

describe('PATCH /users/:id/role', () => {
  const patch = (id, body, token = adminToken) =>
    request(app).patch(`/api/v1/users/${id}/role`).set('Authorization', token).send(body);

  test('200: the admin makes a new account a HOST', async () => {
    const res = await patch(newUserId, { role: 'HOST' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('HOST');
  });

  test('400 VALIDATION_FAILED: a role that does not exist', async () => {
    const res = await patch(newUserId, { role: 'KING' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('404 USER_NOT_FOUND: an id nobody has', async () => {
    const res = await patch(999999, { role: 'HOST' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });

  test('409 CANNOT_CHANGE_OWN_ROLE: an admin cannot change their own role', async () => {
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', adminToken);
    const res = await patch(me.body.user.user_id, { role: 'PLAYER' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CANNOT_CHANGE_OWN_ROLE');
  });

  test('403 FORBIDDEN: a player cannot change roles', async () => {
    const res = await patch(newUserId, { role: 'ADMIN' }, playerToken);
    expect(res.status).toBe(403);
  });
});
