const express = require('express');
const { body } = require('express-validator');
const { authenticate, requireProjectAccess } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const ctrl = require('./executions.controller');

const router = express.Router();
router.use('/:projectId/executions', authenticate, requireProjectAccess());

router.get('/:projectId/executions', ctrl.list);
router.post('/:projectId/executions', requireProjectAccess('tester'), [
  body('name').trim().notEmpty(),
], validate, ctrl.create);
router.get('/:projectId/executions/:execId', ctrl.get);
router.put('/:projectId/executions/:execId', requireProjectAccess('tester'), ctrl.update);
router.delete('/:projectId/executions/:execId', requireProjectAccess('tester'), ctrl.remove);

router.get('/:projectId/executions/:execId/cases', ctrl.listRunCases);
router.put('/:projectId/executions/:execId/cases/:runCaseId', requireProjectAccess('viewer'), ctrl.updateRunCase);

router.post('/:projectId/executions/:execId/cases/:runCaseId/defects', requireProjectAccess('tester'), [
  body('jiraIssueKey').trim().notEmpty(),
], validate, ctrl.linkDefect);

router.get('/:projectId/executions/:execId/report', ctrl.getReport);

module.exports = router;
