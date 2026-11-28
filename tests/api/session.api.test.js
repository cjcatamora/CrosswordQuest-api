// HTTP tests for a whole game: create, join, start, play, rank, close.
// One new game per run, so the codes and nicknames are new each time.
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

const ANSWERS = { 1: 'RIZAL', 2: 'RIVER', 3: 'LUZON', 4: 'RESIN' }; // the seeded demo clues

let host;
let ana;
let ben;
let stranger;
let code;
let clueId;

const api = (method, path, token, body) => {
  let call = request(app)[method](`/api/v1${path}`);
  if (token) call = call.set('Authorization', token);
  return body ? call.send(body) : call;
};

beforeAll(async () => {
  host = await bearer('2099-0001');
  ana = await bearer('2099-0002');
  ben = await bearer('2099-0003');
  stranger = await bearer('2099-0004');
});

describe('creating a game', () => {
  test('401 without a token', async () => {
    const res = await api('post', '/sessions', null, { set_id: 1 });
    expect(res.status).toBe(401);
  });

  test('403 for a player', async () => {
    const res = await api('post', '/sessions', ana, { set_id: 1 });
    expect(res.status).toBe(403);
  });

  test('400 VALIDATION_FAILED without set_id', async () => {
    const res = await api('post', '/sessions', host, {});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('404 QUESTION_SET_NOT_FOUND for a set nobody has', async () => {
    const res = await api('post', '/sessions', host, { set_id: 999999 });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('QUESTION_SET_NOT_FOUND');
  });

  test('201: the server makes a six-digit code', async () => {
    const res = await api('post', '/sessions', host, { set_id: 1 });
    expect(res.status).toBe(201);
    code = res.body.code;
    expect(code).toMatch(/^[1-9]\d{5}$/);
    expect(res.body.status).toBe('WAITING');
  });
});

describe('reading and joining', () => {
  test('200: read one by its code', async () => {
    const res = await api('get', `/sessions/${code}`);
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(code);
  });

  test('400: a code that is not six digits', async () => {
    const res = await api('get', '/sessions/12ab');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('404 SESSION_NOT_FOUND: a code nobody has', async () => {
    const res = await api('get', '/sessions/999999');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('SESSION_NOT_FOUND');
  });

  test('201: two players join', async () => {
    expect((await api('post', `/sessions/${code}/players`, ana, { nickname: 'Ana' })).status).toBe(201);
    expect((await api('post', `/sessions/${code}/players`, ben, { nickname: 'Ben' })).status).toBe(201);
  });

  test('409 NICKNAME_TAKEN: another account picks a taken nickname', async () => {
    const res = await api('post', `/sessions/${code}/players`, stranger, { nickname: 'Ana' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NICKNAME_TAKEN');
  });

  test('400: a nickname that is too short', async () => {
    const res = await api('post', `/sessions/${code}/players`, stranger, { nickname: 'A' });
    expect(res.status).toBe(400);
  });
});

describe('playing', () => {
  test('409 SESSION_NOT_PLAYING: a question before the game starts', async () => {
    const res = await api('get', `/sessions/${code}/question`, ana);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SESSION_NOT_PLAYING');
  });

  test('403: a player cannot start the game', async () => {
    const res = await api('patch', `/sessions/${code}`, ana, { status: 'PLAYING' });
    expect(res.status).toBe(403);
  });

  test('400: status and current_position together', async () => {
    const res = await api('patch', `/sessions/${code}`, host, { status: 'PLAYING', current_position: 2 });
    expect(res.status).toBe(400);
  });

  test('200: the host starts the game and clue 1 is shown', async () => {
    const res = await api('patch', `/sessions/${code}`, host, { status: 'PLAYING' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'PLAYING', current_position: 1 });
  });

  test('403: someone who is not in the game cannot see the question', async () => {
    const res = await api('get', `/sessions/${code}/question`, stranger);
    expect(res.status).toBe(403);
  });

  test('200: a player sees the question, and never the answer', async () => {
    const res = await api('get', `/sessions/${code}/question`, ana);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ position: 1, total: 4 });
    expect(JSON.stringify(res.body)).not.toMatch(/answer_text|is_correct|RIZAL/);
    clueId = res.body.clue_id;
  });

  test('403: someone who is not in the game cannot answer', async () => {
    const res = await api('post', `/sessions/${code}/answers`, stranger, { clue_id: clueId, answer: 'RIZAL' });
    expect(res.status).toBe(403);
  });

  test('409 NOT_CURRENT_QUESTION: an answer for another clue', async () => {
    const res = await api('post', `/sessions/${code}/answers`, ana, { clue_id: 999999, answer: 'RIZAL' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_CURRENT_QUESTION');
  });

  test('400 ANSWER_LENGTH_MISMATCH: the wrong number of letters', async () => {
    const res = await api('post', `/sessions/${code}/answers`, ana, { clue_id: clueId, answer: 'RIZ' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ANSWER_LENGTH_MISMATCH');
  });

  test('400 VALIDATION_FAILED: no answer in the body', async () => {
    const res = await api('post', `/sessions/${code}/answers`, ana, { clue_id: clueId });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('201: a correct answer earns points, and a wrong one earns 0', async () => {
    const right = await api('post', `/sessions/${code}/answers`, ana, { clue_id: clueId, answer: 'rizal' });
    expect(right.status).toBe(201);
    expect(right.body).toMatchObject({ correct: true });
    expect(right.body.points_awarded).toBeGreaterThan(0);
    expect(right.body.score).toBe(right.body.points_awarded);

    const wrong = await api('post', `/sessions/${code}/answers`, ben, { clue_id: clueId, answer: 'RIZAS' });
    expect(wrong.status).toBe(201);
    expect(wrong.body).toMatchObject({ correct: false, points_awarded: 0, score: 0 });
  });

  test('409 ALREADY_ANSWERED: the same player answers the same clue twice', async () => {
    const res = await api('post', `/sessions/${code}/answers`, ana, { clue_id: clueId, answer: 'RIZAL' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_ANSWERED');
  });

  test('409 NOT_NEXT_QUESTION: the host skips a clue', async () => {
    const res = await api('patch', `/sessions/${code}`, host, { current_position: 3 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_NEXT_QUESTION');
  });

  test('every clue is answered by both players, and the host moves on one by one', async () => {
    for (let position = 2; position <= 4; position += 1) {
      const moved = await api('patch', `/sessions/${code}`, host, { current_position: position });
      expect(moved.status).toBe(200);
      const question = await api('get', `/sessions/${code}/question`, ana);
      expect(question.body.position).toBe(position);
      for (const token of [ana, ben]) {
        const res = await api('post', `/sessions/${code}/answers`, token, { clue_id: question.body.clue_id, answer: ANSWERS[position] });
        expect(res.status).toBe(201);
      }
    }
  });

  test('409 NO_MORE_QUESTIONS: after the last clue', async () => {
    const res = await api('patch', `/sessions/${code}`, host, { current_position: 5 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NO_MORE_QUESTIONS');
  });
});

describe('ranking and closing', () => {
  test('200: the leaderboard puts Ana first and shows ranks', async () => {
    const res = await api('get', `/sessions/${code}/leaderboard?limit=10`);
    expect(res.status).toBe(200);
    expect(res.body.data.map((row) => row.nickname)).toEqual(['Ana', 'Ben']);
    expect(res.body.data[0].rank).toBe(1);
    expect(res.body.data[0].score).toBeGreaterThan(res.body.data[1].score);
    expect(res.body.meta.total).toBe(2);
  });

  test('200: limit=1 shows one row and the total stays 2', async () => {
    const res = await api('get', `/sessions/${code}/leaderboard?limit=1`);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta.total).toBe(2);
  });

  test('400: a limit of 0', async () => {
    const res = await api('get', `/sessions/${code}/leaderboard?limit=0`);
    expect(res.status).toBe(400);
  });

  test('200: the host closes the game', async () => {
    const res = await api('patch', `/sessions/${code}`, host, { status: 'FINISHED' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('FINISHED');
  });

  test('409 SESSION_NOT_PLAYING: an answer after the game is closed', async () => {
    const res = await api('post', `/sessions/${code}/answers`, ana, { clue_id: clueId, answer: 'RESIN' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SESSION_NOT_PLAYING');
  });

  test('409 INVALID_STATUS_CHANGE: a finished game cannot be started again', async () => {
    const res = await api('patch', `/sessions/${code}`, host, { status: 'PLAYING' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATUS_CHANGE');
  });

  test('/results lists the game with both players completed', async () => {
    const res = await request(app).get('/api/v1/results').set('X-Hub-Key', process.env.HUB_API_KEY);
    const game = res.body.results.find((g) => g.session_code === code);
    expect(game).toBeDefined();
    expect(game.players.filter((p) => p.completed)).toHaveLength(2);
    expect(game.podium[0].nickname).toBe('Ana');
  });
});
