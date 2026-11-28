// Pure function: no database, no clock. Unit-tested in M4.
// points = round(base x (1 - elapsed / (2 x limit)))
// A wrong answer, or one later than the time limit, earns 0.
const rules = require('../config/game-rules');

function pointsFor(question, isCorrect, elapsedMs) {
  if (!isCorrect) return 0;
  const base = Number(question && question.base_points) || rules.BASE_POINTS;
  const limitMs = (Number(question && question.time_limit_seconds) || rules.TIME_LIMIT_SECONDS) * 1000;
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > limitMs) return 0;
  return Math.round(base * (1 - elapsedMs / (2 * limitMs)));
}

module.exports = { pointsFor };
