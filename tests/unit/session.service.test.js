// UNIT tests for the game rules of a session: who may change it, and in which order.
jest.mock('../../src/repositories/session.repository', () => ({ findByCode: jest.fn(), update: jest.fn() }));
jest.mock('../../src/repositories/gameplay.repository', () => ({ positionsOfSet: jest.fn() }));
jest.mock('../../src/repositories/question-set.repository', () => ({ findById: jest.fn() }));

const sessionRepository = require('../../src/repositories/session.repository');
const gameplayRepository = require('../../src/repositories/gameplay.repository');
const questionSetRepository = require('../../src/repositories/question-set.repository');
const sessionService = require('../../src/services/session.service');

const host = { user_id: 1 };
const session = (changes = {}) => ({ session_id: 7, host_id: 1, set_id: 3, status: 'WAITING', current_position: null, ...changes });

beforeEach(() => {
  jest.resetAllMocks();
  gameplayRepository.positionsOfSet.mockResolvedValue([1, 2, 3, 4]);
  sessionRepository.update.mockImplementation(async (current, changes) => ({ ...current, ...changes }));
});

describe('changing the status', () => {
  test('only the host of the game may change it (403)', async () => {
    sessionRepository.findByCode.mockResolvedValue(session());
    await expect(sessionService.changeStatus('123456', { status: 'PLAYING' }, { user_id: 99 }))
      .rejects.toMatchObject({ status: 403 });
    expect(sessionRepository.update).not.toHaveBeenCalled();
  });

  test('starting shows clue 1 and stores the start time', async () => {
    sessionRepository.findByCode.mockResolvedValue(session());
    await sessionService.changeStatus('123456', { status: 'PLAYING' }, host);
    const changes = sessionRepository.update.mock.calls[0][1];
    expect(changes).toMatchObject({ status: 'PLAYING', current_position: 1 });
    expect(changes.question_started_at).toBeInstanceOf(Date);
  });

  test('a question set with no clues cannot be played (409)', async () => {
    sessionRepository.findByCode.mockResolvedValue(session());
    gameplayRepository.positionsOfSet.mockResolvedValue([]);
    await expect(sessionService.changeStatus('123456', { status: 'PLAYING' }, host))
      .rejects.toMatchObject({ status: 409, code: 'SET_HAS_NO_QUESTIONS' });
    expect(sessionRepository.update).not.toHaveBeenCalled();
  });

  test('a finished game cannot be started again (409)', async () => {
    sessionRepository.findByCode.mockResolvedValue(session({ status: 'FINISHED' }));
    await expect(sessionService.changeStatus('123456', { status: 'PLAYING' }, host))
      .rejects.toMatchObject({ status: 409, code: 'INVALID_STATUS_CHANGE' });
  });
});

describe('moving to the next question', () => {
  const playing = (position) => session({ status: 'PLAYING', current_position: position });

  test('moves one clue forward and restarts the timer', async () => {
    sessionRepository.findByCode.mockResolvedValue(playing(1));
    await sessionService.changeStatus('123456', { currentPosition: 2 }, host);
    const changes = sessionRepository.update.mock.calls[0][1];
    expect(changes.current_position).toBe(2);
    expect(changes.question_started_at).toBeInstanceOf(Date);
  });

  test('skipping a clue answers 409 NOT_NEXT_QUESTION', async () => {
    sessionRepository.findByCode.mockResolvedValue(playing(1));
    await expect(sessionService.changeStatus('123456', { currentPosition: 3 }, host))
      .rejects.toMatchObject({ status: 409, code: 'NOT_NEXT_QUESTION' });
    expect(sessionRepository.update).not.toHaveBeenCalled();
  });

  test('going back answers 409 NOT_NEXT_QUESTION', async () => {
    sessionRepository.findByCode.mockResolvedValue(playing(3));
    await expect(sessionService.changeStatus('123456', { currentPosition: 2 }, host))
      .rejects.toMatchObject({ code: 'NOT_NEXT_QUESTION' });
  });

  test('after the last clue answers 409 NO_MORE_QUESTIONS', async () => {
    sessionRepository.findByCode.mockResolvedValue(playing(4));
    await expect(sessionService.changeStatus('123456', { currentPosition: 5 }, host))
      .rejects.toMatchObject({ status: 409, code: 'NO_MORE_QUESTIONS' });
  });

  test('a game that is not PLAYING cannot move (409)', async () => {
    sessionRepository.findByCode.mockResolvedValue(session());
    await expect(sessionService.changeStatus('123456', { currentPosition: 2 }, host))
      .rejects.toMatchObject({ status: 409, code: 'SESSION_NOT_PLAYING' });
  });
});

describe('creating a game', () => {
  test('a host cannot create a game from a set that belongs to another host (403)', async () => {
    questionSetRepository.findById.mockResolvedValue({ set_id: 3, host_id: 99 });
    await expect(sessionService.create(3, host)).rejects.toMatchObject({ status: 403 });
  });

  test('an unknown question set answers 404', async () => {
    questionSetRepository.findById.mockResolvedValue(null);
    await expect(sessionService.create(3, host)).rejects.toMatchObject({ status: 404, code: 'QUESTION_SET_NOT_FOUND' });
  });
});
