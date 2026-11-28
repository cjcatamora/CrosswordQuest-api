const questionSetRepository = require('../repositories/question-set.repository');
const { notFound, forbidden, conflict } = require('../errors/app-error');

const NOT_OWNER = 'This question set belongs to another host.';
const FROZEN = 'This question set is used by a game and is frozen.';

async function findOrFail(id) {
  const questionSet = await questionSetRepository.findById(id);
  if (!questionSet) throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${id}.`);
  return questionSet;
}

function isOwner(questionSet, user) {
  return String(questionSet.host_id) === String(user.user_id);
}

function list(user, options) {
  return questionSetRepository.findAllByHost(user.user_id, options);
}

async function get(id, user, includeQuestions = false) {
  const questionSet = await questionSetRepository.findById(id, { includeQuestions });
  if (!questionSet) throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${id}.`);
  if (!isOwner(questionSet, user)) throw forbidden(NOT_OWNER);
  return questionSet;
}

function create(data, user) {
  return questionSetRepository.create({ ...data, host_id: user.user_id });
}

async function assertNotUsed(setId, transaction) {
  if (await questionSetRepository.findGameUsingSet(setId, transaction)) {
    throw conflict('QUESTION_SET_IN_USE', FROZEN);
  }
}

function transactEditableSet(id, user, operation) {
  return questionSetRepository.withSetTransaction(id, async (questionSet, transaction) => {
    if (!isOwner(questionSet, user)) throw forbidden(NOT_OWNER);
    await assertNotUsed(questionSet.set_id, transaction);
    return operation(questionSet, transaction);
  }).then((result) => {
    if (result === null) {
      throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${id}.`);
    }
    return result;
  });
}

function update(id, changes, user) {
  return transactEditableSet(id, user, (questionSet, transaction) =>
    questionSetRepository.update(questionSet, changes, transaction));
}

async function remove(id, user) {
  const questionSet = await findOrFail(id);
  if (!isOwner(questionSet, user)) throw forbidden(NOT_OWNER);
  await assertNotUsed(questionSet.set_id);
  await questionSetRepository.remove(questionSet);
}

async function assertEditable(id, user) {
  const questionSet = await findOrFail(id);
  if (!isOwner(questionSet, user)) throw forbidden(NOT_OWNER);
  await assertNotUsed(questionSet.set_id);
  return questionSet;
}

async function listQuestions(id, user, options) {
  const questionSet = await findOrFail(id);
  if (!isOwner(questionSet, user)) throw forbidden(NOT_OWNER);
  return questionSetRepository.findQuestionsBySet(questionSet.set_id, options);
}

function createQuestion(id, data, user) {
  return transactEditableSet(id, user, async (questionSet, transaction) => {
    const lastPosition = await questionSetRepository.maxQuestionPosition(questionSet.set_id, transaction);
    return questionSetRepository.createQuestion({
      ...data,
      set_id: questionSet.set_id,
      answer_length: data.answer_text.length,
      position: (lastPosition || 0) + 1,
    }, transaction);
  });
}

function updateQuestion(id, questionId, changes, user) {
  return transactEditableSet(id, user, async (questionSet, transaction) => {
    const question = await questionSetRepository.findQuestion(questionSet.set_id, questionId, transaction);
    if (!question) throw notFound('QUESTION_NOT_FOUND', `No question has the id ${questionId} in this set.`);
    const updateData = { ...changes };
    if (updateData.answer_text) updateData.answer_length = updateData.answer_text.length;
    return questionSetRepository.updateQuestion(question, updateData, transaction);
  });
}

function removeQuestion(id, questionId, user) {
  return transactEditableSet(id, user, async (questionSet, transaction) => {
    const question = await questionSetRepository.findQuestion(questionSet.set_id, questionId, transaction);
    if (!question) throw notFound('QUESTION_NOT_FOUND', `No question has the id ${questionId} in this set.`);
    await questionSetRepository.removeQuestion(question, transaction);
  });
}

function updateCover(id, coverUrl, user) {
  return transactEditableSet(id, user, (questionSet, transaction) =>
    questionSetRepository.update(questionSet, { cover_url: coverUrl }, transaction));
}

module.exports = {
  findOrFail,
  list,
  get,
  create,
  update,
  remove,
  assertEditable,
  listQuestions,
  createQuestion,
  updateQuestion,
  removeQuestion,
  updateCover,
};
