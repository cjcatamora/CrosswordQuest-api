const { matchedData } = require('express-validator');
const questionSetService = require('../services/question-set.service');
const { envelope } = require('../utils/paginate');
const fs = require('fs/promises');
const path = require('path');

// What a client is allowed to see of a question set.
function toJson(questionSet) {
  const result = {
    id: Number(questionSet.set_id),
    name: questionSet.name,
    host_id: Number(questionSet.host_id),
    created_at: questionSet.created_at,
    cover_url: questionSet.cover_url || null,
  };
  if (questionSet.questions) result.questions = questionSet.questions.map(questionToJson);
  return result;
}

function questionToJson(question) {
  return {
    id: Number(question.clue_id),
    position: question.position,
    direction: question.direction,
    start_row: question.start_row,
    start_col: question.start_col,
    clue_text: question.clue_text,
    answer_text: question.answer_text,
    answer_length: question.answer_length,
  };
}

async function list(req, res) {
  const options = matchedData(req, { locations: ['query'] });
  const result = await questionSetService.list(req.user, options);
  res.status(200).json(envelope(result.rows.map(toJson), result.count, options));
}

async function get(req, res) {
  const { id, include } = matchedData(req, { locations: ['params', 'query'] });
  const questionSet = await questionSetService.get(id, req.user, include === 'questions');
  res.status(200).json(toJson(questionSet));
}

async function create(req, res) {
  const data = matchedData(req, { locations: ['body'] });
  const questionSet = await questionSetService.create(data, req.user);
  res.status(201).json(toJson(questionSet));
}

async function update(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const changes = matchedData(req, { locations: ['body'] });
  const questionSet = await questionSetService.update(id, changes, req.user);
  res.status(200).json(toJson(questionSet));
}

async function remove(req, res) {
  const { id } = matchedData(req);
  await questionSetService.remove(id, req.user);
  res.status(204).end();
}

async function listQuestions(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const options = matchedData(req, { locations: ['query'] });
  const result = await questionSetService.listQuestions(id, req.user, options);
  res.status(200).json(envelope(result.rows.map(questionToJson), result.count, options));
}

async function createQuestion(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const data = matchedData(req, { locations: ['body'] });
  const question = await questionSetService.createQuestion(id, data, req.user);
  res.status(201).json(questionToJson(question));
}

async function updateQuestion(req, res) {
  const { id, questionId } = matchedData(req, { locations: ['params'] });
  const changes = matchedData(req, { locations: ['body'] });
  const question = await questionSetService.updateQuestion(id, questionId, changes, req.user);
  res.status(200).json(questionToJson(question));
}

async function removeQuestion(req, res) {
  const { id, questionId } = matchedData(req, { locations: ['params'] });
  await questionSetService.removeQuestion(id, questionId, req.user);
  res.status(204).end();
}

async function assertEditable(req, res, next) {
  const { id } = matchedData(req, { locations: ['params'] });
  await questionSetService.assertEditable(id, req.user);
  return next();
}

async function uploadCover(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const coverUrl = `/uploads/covers/${path.basename(req.file.filename)}`;
  try {
    const questionSet = await questionSetService.updateCover(id, coverUrl, req.user);
    res.status(200).json(toJson(questionSet));
  } catch (error) {
    await fs.unlink(req.file.path).catch((cleanupError) => console.error(cleanupError));
    throw error;
  }
}

module.exports = {
  list,
  get,
  create,
  update,
  remove,
  listQuestions,
  createQuestion,
  updateQuestion,
  removeQuestion,
  assertEditable,
  uploadCover,
};