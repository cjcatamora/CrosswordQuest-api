const { body, param, query } = require('express-validator');
const { pageRules, sortRules, searchRule } = require('./list.validator');

const idParam = param('id')
  .isInt({ min: 1 }).withMessage('id must be a positive whole number')
  .toInt();

const name = () => body('name') // name VARCHAR(100) NOT NULL
  .exists().withMessage('name is required')
  .bail()
  .isString().withMessage('name must be text')
  .bail()
  .trim()
  .isLength({ min: 2, max: 100 }).withMessage('name must be 2 to 100 characters long');

const createRules = [name()];

// PATCH changes only what is sent. This table has one editable field, so it is required.
const updateRules = [idParam, name()];

const questionSetListRules = [
  ...pageRules,
  ...sortRules(['set_id', 'name', 'created_at']),
  searchRule(),
];

const getRules = [
  idParam,
  query('include').optional().isIn(['questions']).withMessage('include must be questions'),
];

const questionListRules = [
  idParam,
  ...pageRules,
  ...sortRules(['position', 'direction', 'clue_text', 'answer_text']),
  searchRule(),
];

const questionCreateRules = [
  idParam,
  body('direction')
    .exists().withMessage('direction is required')
    .bail()
    .isString().withMessage('direction must be text')
    .bail()
    .isIn(['ACROSS', 'DOWN']).withMessage('direction must be ACROSS or DOWN'),
  body('start_row')
    .exists().withMessage('start_row is required')
    .bail()
    .isInt({ min: 0, max: 20 }).withMessage('start_row must be from 0 to 20')
    .toInt(),
  body('start_col')
    .exists().withMessage('start_col is required')
    .bail()
    .isInt({ min: 0, max: 20 }).withMessage('start_col must be from 0 to 20')
    .toInt(),
  body('clue_text')
    .exists().withMessage('clue_text is required')
    .bail()
    .isString().withMessage('clue_text must be text')
    .bail()
    .trim()
    .isLength({ min: 1, max: 500 }).withMessage('clue_text must be 1 to 500 characters long'),
  body('answer_text')
    .exists().withMessage('answer_text is required')
    .bail()
    .isString().withMessage('answer_text must be text')
    .bail()
    .trim()
    .toUpperCase()
    .matches(/^[A-Z]{1,100}$/).withMessage('answer_text must contain 1 to 100 letters'),
];

const questionUpdateRules = [
  idParam,
  param('questionId')
    .isInt({ min: 1 }).withMessage('questionId must be a positive whole number')
    .toInt(),
  body('direction').optional()
    .isString().withMessage('direction must be text')
    .bail()
    .isIn(['ACROSS', 'DOWN']).withMessage('direction must be ACROSS or DOWN'),
  body('start_row').optional()
    .isInt({ min: 0, max: 20 }).withMessage('start_row must be from 0 to 20')
    .toInt(),
  body('start_col').optional()
    .isInt({ min: 0, max: 20 }).withMessage('start_col must be from 0 to 20')
    .toInt(),
  body('clue_text').optional()
    .isString().withMessage('clue_text must be text')
    .bail()
    .trim()
    .isLength({ min: 1, max: 500 }).withMessage('clue_text must be 1 to 500 characters long'),
  body('answer_text').optional()
    .isString().withMessage('answer_text must be text')
    .bail()
    .trim()
    .toUpperCase()
    .matches(/^[A-Z]{1,100}$/).withMessage('answer_text must contain 1 to 100 letters'),
  body().custom((value) => {
    const editableFields = ['direction', 'start_row', 'start_col', 'clue_text', 'answer_text'];
    if (!editableFields.some((field) => Object.hasOwn(value, field))) {
      throw new Error('At least one question field is required');
    }
    return true;
  }),
];

const questionDeleteRules = [idParam, questionUpdateRules[1]];

module.exports = {
  idParam,
  createRules,
  updateRules,
  questionSetListRules,
  getRules,
  questionListRules,
  questionCreateRules,
  questionUpdateRules,
  questionDeleteRules,
};