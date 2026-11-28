const gameplayRepository = require('../repositories/gameplay.repository');
const playerRepository = require('../repositories/player.repository');
const sessionService = require('./session.service');
const { pointsFor } = require('./scoring');
const rules = require('../config/game-rules');
const { badRequest, forbidden, conflict } = require('../errors/app-error');

const sameId = (a, b) => String(a) === String(b);
const normalize = (text) => String(text).trim().toUpperCase();

function mustBePlaying(session) {
  if (session.status !== 'PLAYING') {
    throw conflict('SESSION_NOT_PLAYING', `This game is ${session.status}, not PLAYING.`);
  }
}

// The host and the seated players may look at the question.
async function currentQuestion(code, user) {
  const session = await sessionService.findOrFail(code);
  const isHost = sameId(session.host_id, user.user_id);
  const seat = await playerRepository.findSeat(session.session_id, user.user_id);
  if (!isHost && !seat) throw forbidden('Only the host and the players of this game can see its question.');

  mustBePlaying(session);

  const clue = await gameplayRepository.clueAtPosition(session.set_id, session.current_position);
  const total = await gameplayRepository.countClues(session.set_id);
  // Only what a player needs. The answer text never leaves the server.
  return {
    position: Number(clue.position),
    total,
    clue_id: Number(clue.clue_id),
    direction: clue.direction,
    start_row: clue.start_row,
    start_col: clue.start_col,
    clue_text: clue.clue_text,
    answer_length: clue.answer_length,
    started_at: session.question_started_at,
    time_limit_seconds: rules.TIME_LIMIT_SECONDS,
  };
}

// The first "no" decides the answer: RUNNING 409, seated 403, current question 409, shape 400.
async function submitAnswer(code, { clue_id: clueId, answer }, user) {
  const session = await sessionService.findOrFail(code);
  mustBePlaying(session);

  const seat = await playerRepository.findSeat(session.session_id, user.user_id);
  if (!seat) throw forbidden('You are not a player in this game.');

  const clue = await gameplayRepository.clueAtPosition(session.set_id, session.current_position);
  if (!clue || !sameId(clue.clue_id, clueId)) {
    throw conflict('NOT_CURRENT_QUESTION', 'That is not the question being played now.');
  }

  const submitted = normalize(answer);
  if (submitted.length !== clue.answer_length || !/^[A-Z]+$/.test(submitted)) {
    throw badRequest('ANSWER_LENGTH_MISMATCH', `The answer must be ${clue.answer_length} letters.`);
  }

  const already = await gameplayRepository.findAnswer(seat.player_id, clue.clue_id);
  if (already) throw conflict('ALREADY_ANSWERED', 'You already answered this question.');

  // The server measures the time. The client cannot send or change it.
  const elapsedMs = Math.max(0, Date.now() - new Date(session.question_started_at).getTime());
  const isCorrect = submitted === normalize(clue.answer_text);
  const points = pointsFor(clue, isCorrect, elapsedMs);

  // A second request at the same instant is stopped by UNIQUE (player_id, clue_id) -> 409.
  const saved = await gameplayRepository.saveAnswer({
    sessionId: session.session_id,
    playerId: seat.player_id,
    clueId: clue.clue_id,
    submitted,
    isCorrect,
    points,
    elapsedMs,
  });

  return { clue_id: Number(clue.clue_id), correct: isCorrect, points_awarded: points, elapsed_ms: elapsedMs, score: saved.score };
}

async function leaderboard(code, limit) {
  const session = await sessionService.findOrFail(code);
  const rows = await gameplayRepository.leaderboard(session.session_id, limit);
  return {
    data: rows.map((r) => ({ rank: Number(r.rank), nickname: r.nickname, color: r.player_color, score: r.score })),
    meta: { limit, total: rows.length ? Number(rows[0].total) : 0 },
  };
}

module.exports = { currentQuestion, submitAnswer, leaderboard };
