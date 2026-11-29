// The single place that maps URLs to route files.
const { Router } = require('express');
const currentUser = require('../middlewares/current-user');

const router = Router();

router.get('/', (req, res) => {
  res.json({
    message: 'CrosswordQuest API is running.',
    health: '/api/v1/health',
    docs: '/api/v1/docs',
  });
});

// Hub Contract endpoints: open to everyone, so they come before currentUser.
router.use('/health', require('./health.routes'));
router.use('/game-info', require('./game-info.routes'));
router.use('/results', require('./results.routes')); // uses X-Hub-Key, not X-Demo-User
router.use(require('./docs.routes'));                // /openapi.json and /docs: anyone may read the documentation

// From here on, req.user says who is calling (or null).
router.use(currentUser);

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));

// Your modules, one line each.
router.use('/question-sets', require('./question-set.routes'));
router.use('/sessions', require('./session.routes'));
// router.use('/sessions', require('./session.routes'));

module.exports = router;