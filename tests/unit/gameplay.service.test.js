// UNIT tests for the answer rules. The repositories are replaced with jest.mock,
// so there is no database: we test only the decisions the service makes.
jest.mock('../../src/repositories/gameplay.repository', () => ({
  clueAtPosition: jest.fn(),
  countClues: jest.fn(),
  findAnswer: jest.fn(),
  saveAnswer: jest.fn(),
}));
jest.mock('../../src/repositories/player.repository', () => ({ findSeat: jest.fn() }));
jest.mock('../../src/services/session.service', () => ({ findOrFail: jest.fn() }));

const gameplayRepository = require('../../src/repositories/gameplay.repository');
const playerRepository = require('../../src/repositories/player.repository');
const sessionService = require('../../src/services/session.service');
const gameplayService = require('../../src/services/gameplay.service');

const user = { user_id: 2 };
const clue = {
  clue_id: 11,
  position: 1,
  direction: 'ACROSS',
  start_row: 1,
  start_col: 1,
  clue_text: 'National hero of the Philippines',
  answer_text: 'RIZAL',
  answer_length: 5,
};
const playingSession = (secondsAgo = 5) => ({
  session_id: 7,
  host_id: 1,
  set_id: 3,
  status: 'PLAYING',
  current_position: 1,
  question_started_at: new Date(Date.now() - secondsAgo * 1000),
});

beforeEach(() => {
  jest.resetAllMocks();
  sessionService.findOrFail.mockResolvedValue(playingSession());
  playerRepository.findSeat.mockResolvedValue({ player_id: 20 });
  gameplayRepository.clueAtPosition.mockResolvedValue(clue);
  gameplayRepository.findAnswer.mockResolvedValue(null);
  gameplayRepository.countClues.mockResolvedValue(4);
  gameplayRepository.saveAnswer.mockImplementation(async (data) => ({ answer: {}, score: data.points }));
});

describe('submitAnswer: the checks run in order', () => {
  test('a game that is not PLAYING answers 409 and saves nothing', async () => {
    sessionService.findOrFail.mockResolvedValue({ ...playingSession(), status: 'WAITING' });
    await expect(gameplayService.submitAnswer('123456', { clue_id: 11, answer: 'RIZAL' }, user))
      .rejects.toMatchObject({ status: 409, code: 'SESSION_NOT_PLAYING' });
    expect(gameplayRepository.saveAnswer).not.toHaveBeenCalled();
  });

  test('a caller who is not seated answers 403 and saves nothing', async () => {
    playerRepository.findSeat.mockResolvedValue(null);
    await expect(gameplayService.submitAnswer('123456', { clue_id: 11, answer: 'RIZAL' }, user))
      .rejects.toMatchObject({ status: 403 });
    expect(gameplayRepository.saveAnswer).not.toHaveBeenCalled();
  });

  test('a clue that is not the current one answers 409', async () => {
    await expect(gameplayService.submitAnswer('123456', { clue_id: 12, answer: 'RIZAL' }, user))
      .rejects.toMatchObject({ status: 409, code: 'NOT_CURRENT_QUESTION' });
    expect(gameplayRepository.saveAnswer).not.toHaveBeenCalled();
  });

  test('an answer with the wrong number of letters answers 400', async () => {
    await expect(gameplayService.submitAnswer('123456', { clue_id: 11, answer: 'RIZ' }, user))
      .rejects.toMatchObject({ status: 400, code: 'ANSWER_LENGTH_MISMATCH' });
    expect(gameplayRepository.saveAnswer).not.toHaveBeenCalled();
  });

  test('a second answer to the same clue answers 409', async () => {
    gameplayRepository.findAnswer.mockResolvedValue({ answer_id: 1 });
    await expect(gameplayService.submitAnswer('123456', { clue_id: 11, answer: 'RIZAL' }, user))
      .rejects.toMatchObject({ status: 409, code: 'ALREADY_ANSWERED' });
    expect(gameplayRepository.saveAnswer).not.toHaveBeenCalled();
  });
});

describe('submitAnswer: scoring', () => {
  test('a correct answer is saved once, with points above 0 and the server time', async () => {
    const result = await gameplayService.submitAnswer('123456', { clue_id: 11, answer: 'RIZAL' }, user);
    expect(gameplayRepository.saveAnswer).toHaveBeenCalledTimes(1);
    const saved = gameplayRepository.saveAnswer.mock.calls[0][0];
    expect(saved).toMatchObject({ playerId: 20, clueId: 11, isCorrect: true });
    expect(saved.points).toBeGreaterThan(0);
    expect(saved.elapsedMs).toBeGreaterThanOrEqual(5000);
    expect(result).toMatchObject({ correct: true, clue_id: 11 });
  });

  test('capitals and spaces do not matter', async () => {
    const result = await gameplayService.submitAnswer('123456', { clue_id: 11, answer: '  rizal ' }, user);
    expect(result.correct).toBe(true);
  });

  test('a wrong answer is saved with 0 points', async () => {
    const result = await gameplayService.submitAnswer('123456', { clue_id: 11, answer: 'RIZAS' }, user);
    expect(gameplayRepository.saveAnswer.mock.calls[0][0]).toMatchObject({ isCorrect: false, points: 0 });
    expect(result).toMatchObject({ correct: false, points_awarded: 0 });
  });

  test('a correct answer after the time limit earns 0', async () => {
    sessionService.findOrFail.mockResolvedValue(playingSession(60));
    const result = await gameplayService.submitAnswer('123456', { clue_id: 11, answer: 'RIZAL' }, user);
    expect(result).toMatchObject({ correct: true, points_awarded: 0 });
  });
});

describe('currentQuestion', () => {
  test('never shows the answer', async () => {
    const question = await gameplayService.currentQuestion('123456', user);
    expect(question).toMatchObject({ clue_id: 11, position: 1, total: 4, answer_length: 5 });
    expect(JSON.stringify(question)).not.toMatch(/RIZAL|answer_text|is_correct/);
  });

  test('a stranger who is not the host or a player answers 403', async () => {
    playerRepository.findSeat.mockResolvedValue(null);
    await expect(gameplayService.currentQuestion('123456', user)).rejects.toMatchObject({ status: 403 });
  });
});
