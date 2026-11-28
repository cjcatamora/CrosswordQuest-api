const fs = require('fs');
const path = require('path');
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

const coverFixture = path.join(__dirname, '..', '..', 'postman', 'fixtures', 'cover.png');
const wrongFileFixture = path.join(__dirname, '..', '..', 'postman', 'fixtures', 'not-a-picture.txt');
const clueData = {
  direction: 'ACROSS',
  start_row: 1,
  start_col: 1,
  clue_text: 'A sample crossword clue',
  answer_text: 'SAMPLE',
};

let hostToken;
let playerToken;
let setId;
let questionId;
let uploadedCoverPath;

beforeAll(async () => {
  hostToken = await bearer('2099-0001');
  playerToken = await bearer('2099-0002');
  const created = await request(app)
    .post('/api/v1/question-sets')
    .set('Authorization', hostToken)
    .send({ name: `Week 13 ${Date.now()}` });
  expect(created.status).toBe(201);
  setId = created.body.id;
});

afterAll(async () => {
  if (uploadedCoverPath) {
    await fs.promises.unlink(uploadedCoverPath).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
  await sequelize.close();
});

test.each(['page=0', 'limit=51', 'sort=host_id'])('question-set list rejects %s', async (query) => {
  const res = await request(app)
    .get(`/api/v1/question-sets?${query}`)
    .set('Authorization', hostToken);
  expect(res.status).toBe(400);
});

test.each([
  { ...clueData, direction: 'SIDEWAYS' },
  { ...clueData, start_row: 21 },
  { ...clueData, answer_text: 'not valid' },
])('question creation rejects invalid crossword data', async (body) => {
  const res = await request(app)
    .post(`/api/v1/question-sets/${setId}/questions`)
    .set('Authorization', hostToken)
    .send(body);
  expect(res.status).toBe(400);
});

test('question bank supports paging, searching, owned clue CRUD, frozen sets, and safe covers', async () => {
  const list = await request(app)
    .get(`/api/v1/question-sets?page=1&limit=1&sort=name&order=asc&q=Week%2013`)
    .set('Authorization', hostToken);
  expect(list.status).toBe(200);
  expect(list.body).toMatchObject({
    data: [expect.objectContaining({ id: setId })],
    meta: { page: 1, limit: 1, total: 1, pages: 1 },
  });

  const empty = await request(app)
    .get(`/api/v1/question-sets?q=not-a-real-question-set`)
    .set('Authorization', hostToken);
  expect(empty.status).toBe(200);
  expect(empty.body).toEqual({ data: [], meta: { page: 1, limit: 10, total: 0, pages: 0 } });

  const badSort = await request(app)
    .get('/api/v1/question-sets?sort=host_id')
    .set('Authorization', hostToken);
  expect(badSort.status).toBe(400);

  const emptyQuestions = await request(app)
    .get(`/api/v1/question-sets/${setId}?include=questions`)
    .set('Authorization', hostToken);
  expect(emptyQuestions.status).toBe(200);
  expect(emptyQuestions.body.questions).toEqual([]);

  const created = await request(app)
    .post(`/api/v1/question-sets/${setId}/questions`)
    .set('Authorization', hostToken)
    .send({ ...clueData, position: 99, answer_length: 1 });
  expect(created.status).toBe(201);
  expect(created.body).toMatchObject({ position: 1, answer_text: 'SAMPLE', answer_length: 6 });
  questionId = created.body.id;

  const included = await request(app)
    .get(`/api/v1/question-sets/${setId}?include=questions`)
    .set('Authorization', hostToken);
  expect(included.body.questions).toHaveLength(1);
  expect(included.body.questions[0].id).toBe(questionId);

  const pagedQuestions = await request(app)
    .get(`/api/v1/question-sets/${setId}/questions?page=1&limit=1&q=sample`)
    .set('Authorization', hostToken);
  expect(pagedQuestions.status).toBe(200);
  expect(pagedQuestions.body.meta).toEqual({ page: 1, limit: 1, total: 1, pages: 1 });

  const playerAdd = await request(app)
    .post(`/api/v1/question-sets/${setId}/questions`)
    .set('Authorization', playerToken)
    .send(clueData);
  expect(playerAdd.status).toBe(403);

  const second = await request(app)
    .post(`/api/v1/question-sets/${setId}/questions`)
    .set('Authorization', hostToken)
    .send({ ...clueData, start_row: 2, clue_text: 'Second clue', answer_text: 'SECOND' });
  expect(second.status).toBe(201);
  expect(second.body.position).toBe(2);

  const updated = await request(app)
    .patch(`/api/v1/question-sets/${setId}/questions/${second.body.id}`)
    .set('Authorization', hostToken)
    .send({ answer_text: 'THIRD' });
  expect(updated.status).toBe(200);
  expect(updated.body).toMatchObject({ answer_text: 'THIRD', answer_length: 5, position: 2 });

  const deleted = await request(app)
    .delete(`/api/v1/question-sets/${setId}/questions/${second.body.id}`)
    .set('Authorization', hostToken);
  expect(deleted.status).toBe(204);

  const invalidAnswer = await request(app)
    .post(`/api/v1/question-sets/${setId}/questions`)
    .set('Authorization', hostToken)
    .send({ ...clueData, answer_text: 'not valid' });
  expect(invalidAnswer.status).toBe(400);

  const wrongType = await request(app)
    .put(`/api/v1/question-sets/${setId}/cover`)
    .set('Authorization', hostToken)
    .attach('cover', fs.readFileSync(wrongFileFixture), 'not-a-picture.txt');
  expect(wrongType.status).toBe(400);

  const tooLarge = await request(app)
    .put(`/api/v1/question-sets/${setId}/cover`)
    .set('Authorization', hostToken)
    .attach('cover', Buffer.alloc(1024 * 1024 + 1), { filename: 'large.png', contentType: 'image/png' });
  expect(tooLarge.status).toBe(413);

  const uploaded = await request(app)
    .put(`/api/v1/question-sets/${setId}/cover`)
    .set('Authorization', hostToken)
    .attach('cover', fs.readFileSync(coverFixture), { filename: 'client-name.png', contentType: 'image/png' });
  expect(uploaded.status).toBe(200);
  expect(uploaded.body.cover_url).toMatch(/^\/uploads\/covers\/set-\d+-[0-9a-f-]+\.png$/);
  uploadedCoverPath = path.join(__dirname, '..', '..', 'uploads', uploaded.body.cover_url.slice('/uploads/'.length));

  const staticFile = await request(app).get(uploaded.body.cover_url);
  expect(staticFile.status).toBe(200);
  expect(staticFile.headers['content-type']).toMatch(/image\/png/);

  const session = await request(app)
    .post('/api/v1/sessions')
    .set('Authorization', hostToken)
    .send({ set_id: setId });
  expect(session.status).toBe(201);

  const frozenEdit = await request(app)
    .patch(`/api/v1/question-sets/${setId}/questions/${questionId}`)
    .set('Authorization', hostToken)
    .send({ clue_text: 'Cannot edit after play starts' });
  expect(frozenEdit.status).toBe(409);
  expect(frozenEdit.body.error.code).toBe('QUESTION_SET_IN_USE');

  const frozenSetUpdate = await request(app)
    .patch(`/api/v1/question-sets/${setId}`)
    .set('Authorization', hostToken)
    .send({ name: 'Frozen set' });
  expect(frozenSetUpdate.status).toBe(409);
  expect(frozenSetUpdate.body.error.code).toBe('QUESTION_SET_IN_USE');
});
