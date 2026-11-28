const { Op } = require('sequelize');
const { sequelize, QuestionSet, Clue, GameSession } = require('../models');
const { toOffset } = require('../utils/paginate');

function findAllByHost(hostId, { page, limit, sort, order, q }) {
  const where = { host_id: hostId };
  if (q) where.name = { [Op.iLike]: `%${q}%` };
  const ordering = [[sort || 'set_id', (order || 'asc').toUpperCase()]];
  if (sort !== 'set_id') ordering.push(['set_id', 'ASC']);

  return QuestionSet.findAndCountAll({
    where,
    ...toOffset({ page, limit }),
    order: ordering,
  });
}
function findById(id, { includeQuestions = false, transaction } = {}) {
  return QuestionSet.findByPk(id, {
    transaction,
    include: includeQuestions
      ? [{ model: Clue, as: 'questions', separate: false }]
      : undefined,
    order: includeQuestions
      ? [[{ model: Clue, as: 'questions' }, 'position', 'ASC']]
      : undefined,
  }); // a row, or null
}
function create(data) {
  return QuestionSet.create(data);
}
function update(questionSet, changes, transaction) {
  return questionSet.update(changes, { transaction });
}
function remove(questionSet) {
  return questionSet.destroy();
}

function findQuestionsBySet(setId, { page, limit, sort, order, q }) {
  const where = { set_id: setId };
  if (q) {
    where[Op.or] = [
      { clue_text: { [Op.iLike]: `%${q}%` } },
      { answer_text: { [Op.iLike]: `%${q}%` } },
    ];
  }
  const ordering = [[sort || 'position', (order || 'asc').toUpperCase()]];
  if (sort !== 'position') ordering.push(['position', 'ASC']);

  return Clue.findAndCountAll({
    where,
    ...toOffset({ page, limit }),
    order: ordering,
  });
}

function findQuestion(setId, questionId, transaction) {
  return Clue.findOne({ where: { clue_id: questionId, set_id: setId }, transaction });
}

function maxQuestionPosition(setId, transaction) {
  return Clue.max('position', { where: { set_id: setId }, transaction });
}

function findGameUsingSet(setId, transaction) {
  return GameSession.findOne({ where: { set_id: setId }, transaction });
}

function withSetTransaction(id, operation) {
  return sequelize.transaction(async (transaction) => {
    const questionSet = await QuestionSet.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!questionSet) return null;
    return operation(questionSet, transaction);
  });
}

function createQuestion(data, transaction) {
  return Clue.create(data, { transaction });
}

function updateQuestion(question, changes, transaction) {
  return question.update(changes, { transaction });
}

function removeQuestion(question, transaction) {
  return question.destroy({ transaction });
}

module.exports = {
  findAllByHost,
  findById,
  create,
  update,
  remove,
  findQuestionsBySet,
  findQuestion,
  maxQuestionPosition,
  findGameUsingSet,
  withSetTransaction,
  createQuestion,
  updateQuestion,
  removeQuestion,
};