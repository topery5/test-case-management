const express = require('express');
const { body } = require('express-validator');
const { authenticate, requireProjectAccess } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const ctrl = require('./test-suites.controller');

const router = express.Router();
router.use('/:projectId/suites', authenticate, requireProjectAccess());

router.get('/:projectId/suites', ctrl.list);
router.post('/:projectId/suites', requireProjectAccess('tester'), [
  body('name').trim().notEmpty(),
], validate, ctrl.create);
router.put('/:projectId/suites/:suiteId', requireProjectAccess('tester'), [
  body('name').optional().trim().notEmpty(),
], validate, ctrl.update);
router.delete('/:projectId/suites/:suiteId', requireProjectAccess('tester'), ctrl.remove);

module.exports = router;
