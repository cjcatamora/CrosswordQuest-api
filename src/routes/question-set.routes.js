const { Router } = require('express');
const controller = require('../controllers/question-set.controller');
const rules = require('../validators/question-set.validator');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');
const uploadCover = require('../middlewares/upload-cover');

const router = Router();

router.use(requireUser('HOST')); // every endpoint in this file is for hosts

router.get('/', rules.questionSetListRules, validate, controller.list);
router.post('/', rules.createRules, validate, controller.create);
router.get('/:id/questions', rules.questionListRules, validate, controller.listQuestions);
router.post('/:id/questions', rules.questionCreateRules, validate, controller.createQuestion);
router.patch('/:id/questions/:questionId', rules.questionUpdateRules, validate, controller.updateQuestion);
router.delete('/:id/questions/:questionId', rules.questionDeleteRules, validate, controller.removeQuestion);
router.put('/:id/cover', rules.idParam, validate, controller.assertEditable, uploadCover, controller.uploadCover);
router.get('/:id', rules.getRules, validate, controller.get);
router.patch('/:id', rules.updateRules, validate, controller.update);
router.delete('/:id', rules.idParam, validate, controller.remove);

module.exports = router;