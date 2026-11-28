const { QueryTypes } = require('sequelize');
const { sequelize, Clue, Answer, Player } = require('../models');

// The positions of a set in play order, for example [1, 2, 3, 4].
async function positionsOfSet(setId) {
  const rows = await Clue.findAll({ where: { set_id: setId }, attributes: ['position'], order: [['position', 'ASC']] });
  return rows.map((row) => Number(row.position));
}

function clueAtPosition(setId, position) {
  return Clue.findOne({ where: { set_id: setId, position } });
}

function countClues(setId) {
  return Clue.count({ where: { set_id: setId } });
}

function findAnswer(playerId, clueId) {
  return Answer.findOne({ where: { player_id: playerId, clue_id: clueId } });
}

// The answer row and the new score are saved together or not at all.
// increment() lets the database do "score = score + n", so two answers at the
// same moment never overwrite each other's points.
function saveAnswer({ sessionId, playerId, clueId, submitted, isCorrect, points, elapsedMs }) {
  return sequelize.transaction(async (transaction) => {
    const answer = await Answer.create({
      session_id: sessionId,
      player_id: playerId,
      clue_id: clueId,
      submitted_answer: submitted,
      is_correct: isCorrect,
      points_awarded: points,
      elapsed_ms: elapsedMs,
    }, { transaction });

    if (points > 0) {
      await Player.increment('score', { by: points, where: { player_id: playerId }, transaction });
    }
    const player = await Player.findByPk(playerId, { transaction });
    return { answer, score: player.score };
  });
}

// RANK() gives equal scores the same rank and skips the next one: 1, 2, 2, 4.
async function leaderboard(sessionId, limit) {
  return sequelize.query(
    `SELECT rank, nickname, player_color, score, total FROM (
       SELECT RANK() OVER (ORDER BY p.score DESC) AS rank,
              COUNT(*) OVER ()                    AS total,
              p.nickname, p.player_color, p.score
         FROM players p
        WHERE p.session_id = :sessionId
     ) ranked
     ORDER BY rank, nickname
     LIMIT :limit`,
    { type: QueryTypes.SELECT, replacements: { sessionId, limit } }
  );
}

module.exports = { positionsOfSet, clueAtPosition, countClues, findAnswer, saveAnswer, leaderboard };
