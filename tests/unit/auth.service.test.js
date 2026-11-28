// UNIT tests for the login and register rules. The repository, the password
// hashing and the token are replaced with jest.mock: no database, no bcrypt delay.
jest.mock('../../src/repositories/user.repository', () => ({ create: jest.fn(), findForLogin: jest.fn() }));
jest.mock('../../src/security/password', () => ({ hash: jest.fn(), matches: jest.fn() }));
jest.mock('../../src/security/token', () => ({ issue: jest.fn(), expiresInSeconds: jest.fn() }));

const userRepository = require('../../src/repositories/user.repository');
const password = require('../../src/security/password');
const token = require('../../src/security/token');
const authService = require('../../src/services/auth.service');

beforeEach(() => jest.resetAllMocks());

async function failureOf(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected the login to fail');
}

describe('login', () => {
  test('an unknown school ID and a wrong password fail with exactly the same error', async () => {
    password.matches.mockResolvedValue(false);

    userRepository.findForLogin.mockResolvedValue(null);
    const unknownId = await failureOf(authService.login('2099-9999', 'whatever123'));

    userRepository.findForLogin.mockResolvedValue({ user_id: 1, password_hash: 'hash' });
    const wrongPassword = await failureOf(authService.login('2099-0001', 'wrong-password1'));

    expect(unknownId.status).toBe(401);
    expect(unknownId.code).toBe('INVALID_CREDENTIALS');
    expect({ status: wrongPassword.status, code: wrongPassword.code, message: wrongPassword.message })
      .toEqual({ status: unknownId.status, code: unknownId.code, message: unknownId.message });
  });

  test('an unknown school ID still runs the password check, so the time does not give it away', async () => {
    password.matches.mockResolvedValue(false);
    userRepository.findForLogin.mockResolvedValue(null);
    await failureOf(authService.login('2099-9999', 'whatever123'));
    expect(password.matches).toHaveBeenCalledWith('whatever123', null);
  });

  test('a correct password returns a token and no token is issued before', async () => {
    const user = { user_id: 1, password_hash: 'hash' };
    userRepository.findForLogin.mockResolvedValue(user);
    password.matches.mockResolvedValue(true);
    token.issue.mockReturnValue('signed.token');
    token.expiresInSeconds.mockReturnValue(3600);

    const result = await authService.login('2099-0001', 'right-password1');
    expect(result).toMatchObject({ token: 'signed.token', expiresIn: 3600, user });
  });

  test('a failed login issues no token', async () => {
    password.matches.mockResolvedValue(false);
    userRepository.findForLogin.mockResolvedValue({ user_id: 1, password_hash: 'hash' });
    await failureOf(authService.login('2099-0001', 'nope'));
    expect(token.issue).not.toHaveBeenCalled();
  });
});

describe('register', () => {
  const data = { school_id: '2099-1234', full_name: 'New Person', email: 'new@demo.test', password: 'Secret-pass-1' };

  test('stores a hash, never the password', async () => {
    password.hash.mockResolvedValue('hashed-value');
    userRepository.create.mockImplementation(async (row) => row);
    await authService.register(data);
    const saved = userRepository.create.mock.calls[0][0];
    expect(saved.password_hash).toBe('hashed-value');
    expect(JSON.stringify(saved)).not.toContain('Secret-pass-1');
  });

  test('a new account is always a PLAYER, even when the request asks for ADMIN', async () => {
    password.hash.mockResolvedValue('hashed-value');
    userRepository.create.mockImplementation(async (row) => row);
    await authService.register({ ...data, role: 'ADMIN' });
    expect(userRepository.create.mock.calls[0][0].role).toBe('PLAYER');
  });
});
