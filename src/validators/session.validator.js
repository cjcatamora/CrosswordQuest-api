const { body, param, query } = require('express-validator');

// Hub Contract rule: a join code is six digits and does not start with 0.
const codeParam = param('code')
  .matches(/^[1-9][0-9]{5}$/).withMessage('the join code must be six digits');

const createRules = [
  body('set_id')
    .exists().withMessage('set_id is required')
    .bail()
    .isInt({ min: 1 }).withMessage('set_id must be a positive whole number')
    .toInt(),
];

// PATCH changes the status OR moves to the next question: exactly one of the two.
const statusRules = [
  codeParam,
  body('status')
    .optional()
    .isIn(['PLAYING', 'FINISHED']).withMessage('status must be PLAYING or FINISHED'),
  body('current_position')
    .optional()
    .isInt({ min: 1 }).withMessage('current_position must be a positive whole number')
    .toInt(),
  body().custom((value, { req }) => {
    const sent = ['status', 'current_position'].filter((key) => req.body && req.body[key] !== undefined);
    if (sent.length !== 1) throw new Error('send exactly one of status or current_position');
    return true;
  }),
];

const joinRules = [ // nickname VARCHAR(30) NOT NULL
  codeParam,
  body('nickname')
    .exists().withMessage('nickname is required')
    .bail()
    .isString().withMessage('nickname must be text')
    .bail()
    .trim()
    .isLength({ min: 2, max: 30 }).withMessage('nickname must be 2 to 30 characters long'),
];

// The answer request carries ONLY the clue and the answer. Time and score are the server's.
const answerRules = [
  codeParam,
  body('clue_id')
    .exists().withMessage('clue_id is required')
    .bail()
    .isInt({ min: 1 }).withMessage('clue_id must be a positive whole number')
    .toInt(),
  body('answer')
    .exists().withMessage('answer is required')
    .bail()
    .isString().withMessage('answer must be text')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 }).withMessage('answer must be 1 to 100 characters long'),
];

const leaderboardRules = [
  codeParam,
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 }).withMessage('limit must be a whole number from 1 to 50')
    .toInt(),
];

module.exports = { codeParam, createRules, statusRules, joinRules, answerRules, leaderboardRules };
