const express = require('express');
const { body } = require('express-validator');
const { authenticate, requireProjectAccess } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const ctrl = require('./test-plans.controller');

const router = express.Router();
router.use('/:projectId/plans', authenticate, requireProjectAccess());

router.get('/:projectId/plans', ctrl.list);
router.post('/:projectId/plans', requireProjectAccess('tester'), [
  body('name').trim().notEmpty(),
  body('status').optional().isIn(['draft', 'active', 'completed', 'archived']),
], validate, ctrl.create);
router.get('/:projectId/plans/:planId', ctrl.get);
router.put('/:projectId/plans/:planId', requireProjectAccess('tester'), ctrl.update);
router.delete('/:projectId/plans/:planId', requireProjectAccess('tester'), ctrl.remove);
router.post('/:projectId/plans/:planId/cases', requireProjectAccess('tester'), ctrl.addCases);
router.delete('/:projectId/plans/:planId/cases', requireProjectAccess('tester'), ctrl.removeCases);

module.exports = router;
